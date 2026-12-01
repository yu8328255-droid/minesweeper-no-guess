/**
 * No-Guess Minesweeper Logical Solver & Board Generator (v2)
 * Works in both Browser (window.MinesweeperSolver) and Node.js (module.exports).
 *
 * Features:
 *   - Deterministic seeded PRNG (Mulberry32) for reproducible shareable boards
 *   - 4-tier logical deduction engine with clue-cell attribution:
 *       1. Single-cell trivial deduction
 *       2. Pairwise subset / difference constraint deduction
 *       3. Connected-component backtracking (Tank Solver)
 *       4. Global mine-count coupling across components + non-frontier
 *   - 3BV (Bechtel's Board Benchmark Value) calculation
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MinesweeperSolver = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DR = [-1, -1, -1, 0, 0, 1, 1, 1];
  const DC = [-1, 0, 1, -1, 1, -1, 0, 1];

  // --- Seeded PRNG (Mulberry32) ---
  const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  function randomSeedCode(len = 6) {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
    }
    return out;
  }

  function hashSeedString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str).trim().toUpperCase();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let a = typeof seed === 'number' ? (seed >>> 0) : hashSeedString(seed);
    return function nextRand() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Precompute neighbor index lists for a given (rows, cols)
  function buildNeighbors(rows, cols) {
    const total = rows * cols;
    const neighbors = new Array(total);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const list = [];
        for (let d = 0; d < 8; d++) {
          const nr = r + DR[d];
          const nc = c + DC[d];
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            list.push(nr * cols + nc);
          }
        }
        neighbors[idx] = list;
      }
    }
    return neighbors;
  }

  function computeNumbers(rows, cols, mines, neighbors) {
    const total = rows * cols;
    const nums = new Int8Array(total);
    for (let i = 0; i < total; i++) {
      if (mines[i]) {
        nums[i] = -1;
        continue;
      }
      let count = 0;
      const nb = neighbors[i];
      for (let j = 0; j < nb.length; j++) {
        if (mines[nb[j]]) count++;
      }
      nums[i] = count;
    }
    return nums;
  }

  /**
   * Compute 3BV (Bechtel's Board Benchmark Value):
   * minimum number of left-clicks required to clear the board without flags.
   */
  function compute3BV(rows, cols, mines, nums, neighbors) {
    const total = rows * cols;
    if (!neighbors) neighbors = buildNeighbors(rows, cols);
    const marked = new Uint8Array(total);
    let bbbv = 0;

    // 1. Each connected opening (0-region + its numbered border) costs 1 click
    const queue = [];
    for (let i = 0; i < total; i++) {
      if (!mines[i] && nums[i] === 0 && !marked[i]) {
        bbbv++;
        marked[i] = 1;
        queue.push(i);
        while (queue.length > 0) {
          const cur = queue.pop();
          const nb = neighbors[cur];
          for (let j = 0; j < nb.length; j++) {
            const ni = nb[j];
            if (!marked[ni] && !mines[ni]) {
              marked[ni] = 1;
              if (nums[ni] === 0) queue.push(ni);
            }
          }
        }
      }
    }

    // 2. Each remaining unmarked non-mine numbered cell costs 1 click
    for (let i = 0; i < total; i++) {
      if (!mines[i] && !marked[i]) bbbv++;
    }

    return bbbv;
  }

  /**
   * Find one logical deduction step on a partially revealed board,
   * including the clue cells (`sources`) that logically prove the deduction.
   *
   * @returns {{ safe: number[], mines: number[], sources: number[], rule: string, reason: string } | null}
   */
  function findDeduction(rows, cols, totalMines, boardNums, state, neighbors, maxComponentSize = 22) {
    const total = rows * cols;
    if (!neighbors) neighbors = buildNeighbors(rows, cols);

    const safeSet = new Set();
    const mineSet = new Set();
    const safeSource = new Map();  // targetCell -> sourceCells[]
    const mineSource = new Map();

    // --- Rule 1: Single-cell trivial deduction ---
    const activeConstraints = [];
    let flaggedCount = 0;
    let unrevCount = 0;

    for (let i = 0; i < total; i++) {
      const s = state[i];
      if (s === 2) {
        flaggedCount++;
      } else if (s === 0) {
        unrevCount++;
      } else if (s === 1) {
        const val = boardNums[i];
        if (val <= 0) continue;
        const nb = neighbors[i];
        let f = 0;
        const unrev = [];
        for (let j = 0; j < nb.length; j++) {
          const ni = nb[j];
          if (state[ni] === 2) f++;
          else if (state[ni] === 0) unrev.push(ni);
        }
        if (unrev.length === 0) continue;
        const rem = val - f;
        if (rem === 0) {
          for (let j = 0; j < unrev.length; j++) {
            safeSet.add(unrev[j]);
            if (!safeSource.has(unrev[j])) safeSource.set(unrev[j], [i]);
          }
        } else if (rem === unrev.length) {
          for (let j = 0; j < unrev.length; j++) {
            mineSet.add(unrev[j]);
            if (!mineSource.has(unrev[j])) mineSource.set(unrev[j], [i]);
          }
        } else if (rem > 0 && rem < unrev.length) {
          activeConstraints.push({ cell: i, rem, unrev });
        }
      }
    }

    if (safeSet.size > 0 || mineSet.size > 0) {
      const safe = Array.from(safeSet);
      const mines = Array.from(mineSet);
      const sources = safe.length > 0
        ? (safeSource.get(safe[0]) || [])
        : (mineSource.get(mines[0]) || []);
      return {
        safe,
        mines,
        sources,
        rule: 'trivial',
        reason: '基础推理：蓝色高亮数字周围的剩余雷数恰好为 0 或等于未翻开格数'
      };
    }

    const remainingMines = totalMines - flaggedCount;
    if (remainingMines === 0 && unrevCount > 0) {
      const allSafe = [];
      for (let i = 0; i < total; i++) {
        if (state[i] === 0) allSafe.push(i);
      }
      return {
        safe: allSafe,
        mines: [],
        sources: [],
        rule: 'global',
        reason: '全局雷数推理：所有雷均已标出，剩余未翻开格子全部安全'
      };
    }
    if (remainingMines === unrevCount && unrevCount > 0) {
      const allMines = [];
      for (let i = 0; i < total; i++) {
        if (state[i] === 0) allMines.push(i);
      }
      return {
        safe: [],
        mines: allMines,
        sources: [],
        rule: 'global',
        reason: '全局雷数推理：剩余未翻开格数等于剩余雷数，全部为雷'
      };
    }

    if (activeConstraints.length === 0) return null;

    // --- Rule 2: Pairwise subset / difference constraint deduction ---
    const cellToConstraints = new Map();
    for (let ci = 0; ci < activeConstraints.length; ci++) {
      const u = activeConstraints[ci].unrev;
      for (let j = 0; j < u.length; j++) {
        const cell = u[j];
        let arr = cellToConstraints.get(cell);
        if (!arr) {
          arr = [];
          cellToConstraints.set(cell, arr);
        }
        arr.push(ci);
      }
    }

    const visitedPairs = new Set();
    for (let ci = 0; ci < activeConstraints.length; ci++) {
      const cA = activeConstraints[ci];
      const uA = cA.unrev;
      const candidates = new Set();
      for (let j = 0; j < uA.length; j++) {
        const list = cellToConstraints.get(uA[j]);
        for (let k = 0; k < list.length; k++) {
          if (list[k] > ci) candidates.add(list[k]);
        }
      }
      for (const cj of candidates) {
        const pairKey = ci * activeConstraints.length + cj;
        if (visitedPairs.has(pairKey)) continue;
        visitedPairs.add(pairKey);

        const cB = activeConstraints[cj];
        const uB = cB.unrev;

        const diffAB = [];
        const diffBA = [];
        for (let j = 0; j < uA.length; j++) {
          if (uB.indexOf(uA[j]) === -1) diffAB.push(uA[j]);
        }
        for (let j = 0; j < uB.length; j++) {
          if (uA.indexOf(uB[j]) === -1) diffBA.push(uB[j]);
        }

        const delta = cA.rem - cB.rem;
        const pairSrc = [cA.cell, cB.cell];
        if (delta === diffAB.length && (diffAB.length > 0 || diffBA.length > 0)) {
          for (let j = 0; j < diffAB.length; j++) {
            mineSet.add(diffAB[j]);
            if (!mineSource.has(diffAB[j])) mineSource.set(diffAB[j], pairSrc);
          }
          for (let j = 0; j < diffBA.length; j++) {
            safeSet.add(diffBA[j]);
            if (!safeSource.has(diffBA[j])) safeSource.set(diffBA[j], pairSrc);
          }
        } else if (-delta === diffBA.length && (diffAB.length > 0 || diffBA.length > 0)) {
          for (let j = 0; j < diffBA.length; j++) {
            mineSet.add(diffBA[j]);
            if (!mineSource.has(diffBA[j])) mineSource.set(diffBA[j], pairSrc);
          }
          for (let j = 0; j < diffAB.length; j++) {
            safeSet.add(diffAB[j]);
            if (!safeSource.has(diffAB[j])) safeSource.set(diffAB[j], pairSrc);
          }
        }
      }
    }

    if (safeSet.size > 0 || mineSet.size > 0) {
      const safe = Array.from(safeSet);
      const mines = Array.from(mineSet);
      const sources = safe.length > 0
        ? (safeSource.get(safe[0]) || [])
        : (mineSource.get(mines[0]) || []);
      return {
        safe,
        mines,
        sources,
        rule: 'subset',
        reason: '差集推理：对比两个蓝色高亮数字的约束范围，消元后确定该格'
      };
    }

    // --- Rule 3: Connected-component Backtracking (Tank Solver) + Global Mine Count ---
    const frontierCells = Array.from(cellToConstraints.keys());
    const frontierSet = new Set(frontierCells);
    const nonFrontierCells = [];
    for (let i = 0; i < total; i++) {
      if (state[i] === 0 && !frontierSet.has(i)) {
        nonFrontierCells.push(i);
      }
    }

    const visitedCell = new Set();
    const components = [];

    for (let i = 0; i < frontierCells.length; i++) {
      const startCell = frontierCells[i];
      if (visitedCell.has(startCell)) continue;

      const compCells = [];
      const compConstraintSet = new Set();
      const queue = [startCell];
      visitedCell.add(startCell);

      while (queue.length > 0) {
        const cur = queue.pop();
        compCells.push(cur);
        const cList = cellToConstraints.get(cur);
        for (let j = 0; j < cList.length; j++) {
          const ci = cList[j];
          if (!compConstraintSet.has(ci)) {
            compConstraintSet.add(ci);
            const u = activeConstraints[ci].unrev;
            for (let k = 0; k < u.length; k++) {
              if (!visitedCell.has(u[k])) {
                visitedCell.add(u[k]);
                queue.push(u[k]);
              }
            }
          }
        }
      }

      components.push({
        cells: compCells,
        constraintIndices: Array.from(compConstraintSet)
      });
    }

    const compResults = [];
    let allComponentsSolved = true;

    for (let ci = 0; ci < components.length; ci++) {
      const comp = components[ci];
      if (comp.cells.length > maxComponentSize) {
        allComponentsSolved = false;
        compResults.push(null);
        continue;
      }

      const res = solveComponent(comp.cells, comp.constraintIndices, activeConstraints, remainingMines);
      if (!res || res.solutionCount === 0) {
        allComponentsSolved = false;
        compResults.push(null);
        continue;
      }

      compResults.push(res);
      const compSrc = comp.constraintIndices.map(idx => activeConstraints[idx].cell);

      for (let v = 0; v < comp.cells.length; v++) {
        if (res.mineMask[v] === 1) {
          mineSet.add(comp.cells[v]);
          if (!mineSource.has(comp.cells[v])) mineSource.set(comp.cells[v], compSrc);
        } else if (res.mineMask[v] === 0) {
          safeSet.add(comp.cells[v]);
          if (!safeSource.has(comp.cells[v])) safeSource.set(comp.cells[v], compSrc);
        }
      }
    }

    if (safeSet.size > 0 || mineSet.size > 0) {
      const safe = Array.from(safeSet);
      const mines = Array.from(mineSet);
      const sources = safe.length > 0
        ? (safeSource.get(safe[0]) || [])
        : (mineSource.get(mines[0]) || []);
      return {
        safe,
        mines,
        sources,
        rule: 'tank',
        reason: '组合推理：穷举蓝色高亮数字区域的所有合法布雷方案，该格结果唯一确定'
      };
    }

    // Global mine-count coupling
    if (allComponentsSolved && compResults.length > 0) {
      let sumMin = 0;
      let sumMax = 0;
      const allSrc = [];
      for (let ci = 0; ci < compResults.length; ci++) {
        sumMin += compResults[ci].minMines;
        sumMax += compResults[ci].maxMines;
        const cIdxList = components[ci].constraintIndices;
        for (let k = 0; k < cIdxList.length; k++) allSrc.push(activeConstraints[cIdxList[k]].cell);
      }

      if (nonFrontierCells.length > 0) {
        if (sumMin === remainingMines) {
          for (let j = 0; j < nonFrontierCells.length; j++) {
            safeSet.add(nonFrontierCells[j]);
            safeSource.set(nonFrontierCells[j], allSrc);
          }
        } else if (sumMax + nonFrontierCells.length === remainingMines) {
          for (let j = 0; j < nonFrontierCells.length; j++) {
            mineSet.add(nonFrontierCells[j]);
            mineSource.set(nonFrontierCells[j], allSrc);
          }
        }
      }

      for (let ci = 0; ci < compResults.length; ci++) {
        const res = compResults[ci];
        const comp = components[ci];
        const otherMin = sumMin - res.minMines;
        const otherMax = sumMax - res.maxMines + nonFrontierCells.length;
        const kMin = Math.max(res.minMines, remainingMines - otherMax);
        const kMax = Math.min(res.maxMines, remainingMines - otherMin);

        if (kMin > res.minMines || kMax < res.maxMines) {
          for (let v = 0; v < comp.cells.length; v++) {
            let canBeMine = false;
            let canBeSafe = false;
            for (let k = kMin; k <= kMax; k++) {
              const bucket = res.byCount[k];
              if (!bucket) continue;
              if (bucket.hasMine[v]) canBeMine = true;
              if (bucket.hasSafe[v]) canBeSafe = true;
              if (canBeMine && canBeSafe) break;
            }
            if (canBeMine && !canBeSafe) {
              mineSet.add(comp.cells[v]);
              mineSource.set(comp.cells[v], allSrc);
            } else if (canBeSafe && !canBeMine) {
              safeSet.add(comp.cells[v]);
              safeSource.set(comp.cells[v], allSrc);
            }
          }
        }
      }

      if (safeSet.size > 0 || mineSet.size > 0) {
        const safe = Array.from(safeSet);
        const mines = Array.from(mineSet);
        const sources = safe.length > 0
          ? (safeSource.get(safe[0]) || [])
          : (mineSource.get(mines[0]) || []);
        return {
          safe,
          mines,
          sources,
          rule: 'global-tank',
          reason: '剩余雷数联立推理：结合全局剩余雷数与蓝色边界约束，得出唯一确定格'
        };
      }
    }

    return null;
  }

  function solveComponent(compCells, constraintIndices, activeConstraints, maxTotalMines) {
    const n = compCells.length;
    const m = constraintIndices.length;

    const cellToLocal = new Map();
    for (let i = 0; i < n; i++) cellToLocal.set(compCells[i], i);

    const varDegree = new Int32Array(n);
    const rawConstraints = new Array(m);
    for (let j = 0; j < m; j++) {
      const c = activeConstraints[constraintIndices[j]];
      const vars = [];
      for (let k = 0; k < c.unrev.length; k++) {
        const li = cellToLocal.get(c.unrev[k]);
        vars.push(li);
        varDegree[li]++;
      }
      rawConstraints[j] = { rem: c.rem, vars };
    }

    const order = new Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    order.sort((a, b) => varDegree[b] - varDegree[a]);

    const oldToNew = new Int32Array(n);
    for (let i = 0; i < n; i++) oldToNew[order[i]] = i;

    const varConstraints = Array.from({ length: n }, () => []);
    const cRem = new Int32Array(m);
    const cUnassigned = new Int32Array(m);
    for (let j = 0; j < m; j++) {
      cRem[j] = rawConstraints[j].rem;
      cUnassigned[j] = rawConstraints[j].vars.length;
      for (let k = 0; k < rawConstraints[j].vars.length; k++) {
        const nv = oldToNew[rawConstraints[j].vars[k]];
        varConstraints[nv].push(j);
      }
    }

    const assignment = new Uint8Array(n);
    const byCount = Object.create(null);
    let solutionCount = 0;
    let minMines = n + 1;
    let maxMines = -1;
    const seenMask = new Uint8Array(n);
    const MAX_SOLUTIONS = 80000;
    let aborted = false;

    function backtrack(idx, minesPlaced) {
      if (aborted) return;
      if (minesPlaced > maxTotalMines) return;

      if (idx === n) {
        solutionCount++;
        if (solutionCount > MAX_SOLUTIONS) {
          aborted = true;
          return;
        }
        if (minesPlaced < minMines) minMines = minesPlaced;
        if (minesPlaced > maxMines) maxMines = minesPlaced;

        let bucket = byCount[minesPlaced];
        if (!bucket) {
          bucket = {
            hasMine: new Uint8Array(n),
            hasSafe: new Uint8Array(n)
          };
          byCount[minesPlaced] = bucket;
        }
        for (let i = 0; i < n; i++) {
          const origIdx = order[i];
          if (assignment[i]) {
            seenMask[origIdx] |= 2;
            bucket.hasMine[origIdx] = 1;
          } else {
            seenMask[origIdx] |= 1;
            bucket.hasSafe[origIdx] = 1;
          }
        }
        return;
      }

      const cList = varConstraints[idx];

      for (let val = 0; val <= 1; val++) {
        let valid = true;
        for (let k = 0; k < cList.length; k++) {
          const cj = cList[k];
          const newRem = cRem[cj] - val;
          const newUn = cUnassigned[cj] - 1;
          if (newRem < 0 || newRem > newUn) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;

        assignment[idx] = val;
        for (let k = 0; k < cList.length; k++) {
          const cj = cList[k];
          cRem[cj] -= val;
          cUnassigned[cj] -= 1;
        }

        backtrack(idx + 1, minesPlaced + val);

        for (let k = 0; k < cList.length; k++) {
          const cj = cList[k];
          cRem[cj] += val;
          cUnassigned[cj] += 1;
        }

        if (aborted) return;
      }
    }

    backtrack(0, 0);

    if (aborted || solutionCount === 0) return null;

    const mineMask = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (seenMask[i] === 1) mineMask[i] = 0;
      else if (seenMask[i] === 2) mineMask[i] = 1;
      else mineMask[i] = 2;
    }

    return { solutionCount, minMines, maxMines, mineMask, byCount };
  }

  function solveBoard(rows, cols, totalMines, mines, startR, startC, neighbors) {
    const total = rows * cols;
    if (!neighbors) neighbors = buildNeighbors(rows, cols);
    const nums = computeNumbers(rows, cols, mines, neighbors);

    const state = new Uint8Array(total);
    let revealedCount = 0;
    const targetSafe = total - totalMines;

    const queue = [];
    function revealCell(idx) {
      if (state[idx] !== 0) return;
      if (mines[idx]) {
        throw new Error('Solver bug: attempted to reveal a mine at ' + idx);
      }
      state[idx] = 1;
      revealedCount++;
      if (nums[idx] === 0) {
        queue.push(idx);
        while (queue.length > 0) {
          const cur = queue.pop();
          const nb = neighbors[cur];
          for (let j = 0; j < nb.length; j++) {
            const ni = nb[j];
            if (state[ni] === 0) {
              state[ni] = 1;
              revealedCount++;
              if (nums[ni] === 0) queue.push(ni);
            }
          }
        }
      }
    }

    revealCell(startR * cols + startC);

    let steps = 0;
    const ruleRank = { trivial: 1, subset: 2, tank: 3, 'global-tank': 4, global: 1 };
    let maxRule = 'trivial';

    while (revealedCount < targetSafe) {
      const ded = findDeduction(rows, cols, totalMines, nums, state, neighbors, 22);
      if (!ded) break;
      steps++;
      if ((ruleRank[ded.rule] || 0) > (ruleRank[maxRule] || 0)) {
        maxRule = ded.rule;
      }
      for (let i = 0; i < ded.mines.length; i++) {
        state[ded.mines[i]] = 2;
      }
      for (let i = 0; i < ded.safe.length; i++) {
        revealCell(ded.safe[i]);
      }
    }

    return {
      solved: revealedCount === targetSafe,
      revealedCount,
      targetSafe,
      steps,
      maxRule,
      state,
      nums
    };
  }

  /**
   * Generate a guaranteed No-Guess Minesweeper board for a given first click (startR, startC).
   * Supports deterministic `options.seed` so any board can be shared and replayed identically.
   */
  function generateNoGuessBoard(rows, cols, totalMines, startR, startC, options = {}) {
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const total = rows * cols;
    const neighbors = buildNeighbors(rows, cols);
    const startIdx = startR * cols + startC;

    const seed = (options.seed && String(options.seed).trim().toUpperCase()) || randomSeedCode(6);
    const rand = createRng(`${seed}:${rows}x${cols}:${totalMines}:${startR},${startC}`);

    const safeZone = new Set([startIdx]);
    const startNb = neighbors[startIdx];
    for (let i = 0; i < startNb.length; i++) safeZone.add(startNb[i]);

    if (total - safeZone.size < totalMines) {
      safeZone.clear();
      safeZone.add(startIdx);
    }

    const candidates = [];
    for (let i = 0; i < total; i++) {
      if (!safeZone.has(i)) candidates.push(i);
    }

    const maxAttempts = options.maxAttempts || 400;
    const maxRepairsPerAttempt = options.maxRepairsPerAttempt || 20;
    const mines = new Uint8Array(total);

    let bestMines = null;
    let bestProgress = -1;
    let totalChecks = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      mines.fill(0);
      for (let i = 0; i < totalMines; i++) {
        const j = i + Math.floor(rand() * (candidates.length - i));
        const tmp = candidates[i];
        candidates[i] = candidates[j];
        candidates[j] = tmp;
        mines[candidates[i]] = 1;
      }

      for (let repair = 0; repair <= maxRepairsPerAttempt; repair++) {
        totalChecks++;
        const res = solveBoard(rows, cols, totalMines, mines, startR, startC, neighbors);

        if (res.solved) {
          const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const finalMines = new Uint8Array(mines);
          return {
            mines: finalMines,
            nums: res.nums,
            bbbv: compute3BV(rows, cols, finalMines, res.nums, neighbors),
            seed,
            attempts: totalChecks,
            timeMs: Math.round((endTime - startTime) * 10) / 10,
            maxRule: res.maxRule,
            guaranteed: true
          };
        }

        if (res.revealedCount > bestProgress) {
          bestProgress = res.revealedCount;
          bestMines = new Uint8Array(mines);
        }

        if (repair < maxRepairsPerAttempt && res.revealedCount >= res.targetSafe * 0.35) {
          if (!repairStuckRegion(mines, res.state, neighbors, safeZone, rand)) {
            break;
          }
        } else {
          break;
        }
      }
    }

    const fallbackMines = bestMines || new Uint8Array(mines);
    const nums = computeNumbers(rows, cols, fallbackMines, neighbors);
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      mines: fallbackMines,
      nums,
      bbbv: compute3BV(rows, cols, fallbackMines, nums, neighbors),
      seed,
      attempts: totalChecks,
      timeMs: Math.round((endTime - startTime) * 10) / 10,
      maxRule: 'fallback',
      guaranteed: false
    };
  }

  function repairStuckRegion(mines, state, neighbors, safeZone, rand) {
    const total = mines.length;
    const unrevMines = [];
    const unrevSafes = [];
    const frontierMines = [];
    const frontierSafes = [];

    for (let i = 0; i < total; i++) {
      if (state[i] !== 0 || safeZone.has(i)) continue;
      let isFrontier = false;
      const nb = neighbors[i];
      for (let j = 0; j < nb.length; j++) {
        if (state[nb[j]] === 1) {
          isFrontier = true;
          break;
        }
      }
      if (mines[i]) {
        unrevMines.push(i);
        if (isFrontier) frontierMines.push(i);
      } else {
        unrevSafes.push(i);
        if (isFrontier) frontierSafes.push(i);
      }
    }

    if (unrevMines.length === 0 || unrevSafes.length === 0) return false;

    const minePool = frontierMines.length > 0 ? frontierMines : unrevMines;
    const safePool = unrevSafes.length > frontierSafes.length
      ? unrevSafes.filter(x => frontierSafes.indexOf(x) === -1)
      : unrevSafes;

    const mIdx = minePool[Math.floor(rand() * minePool.length)];
    const sIdx = safePool[Math.floor(rand() * safePool.length)];

    mines[mIdx] = 0;
    mines[sIdx] = 1;
    return true;
  }

  return {
    randomSeedCode,
    buildNeighbors,
    computeNumbers,
    compute3BV,
    findDeduction,
    solveBoard,
    generateNoGuessBoard
  };
}));
