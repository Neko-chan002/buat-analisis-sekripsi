/**
 * StatSkripsi - Statistical Core Engine
 * Implements mathematical formulas for thesis (skripsi) data processing.
 */

const StatsEngine = {
  // --- Basic Utilities ---
  
  sum(arr) {
    return arr.reduce((a, b) => a + b, 0);
  },

  mean(arr) {
    if (arr.length === 0) return 0;
    return this.sum(arr) / arr.length;
  },

  variance(arr, isSample = true) {
    if (arr.length <= 1) return 0;
    const avg = this.mean(arr);
    const sumSq = arr.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0);
    return sumSq / (arr.length - (isSample ? 1 : 0));
  },

  stdDev(arr, isSample = true) {
    return Math.sqrt(this.variance(arr, isSample));
  },

  min(arr) {
    if (arr.length === 0) return 0;
    return Math.min(...arr);
  },

  max(arr) {
    if (arr.length === 0) return 0;
    return Math.max(...arr);
  },

  // --- Probability Distributions (Lanczos & Incomplete Beta) ---

  // Log-Gamma function approximation (Lanczos)
  lnGamma(x) {
    const coef = [
      76.18009172947146, -86.50532032941677,
      24.01409824083091, -1.231739572450155,
      0.1208650973866179e-2, -0.5395239384953e-5
    ];
    let y = x;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j <= 5; j++) {
      ser += coef[j] / ++y;
    }
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  },

  // Regularized Incomplete Beta function I_x(a, b) using continued fraction (Lentz's method)
  betaInc(x, a, b) {
    if (x < 0 || x > 1) return NaN;
    if (x === 0) return 0;
    if (x === 1) return 1;

    // Symmetry relation
    if (x > (a + 1) / (a + b + 2)) {
      return 1 - this.betaInc(1 - x, b, a);
    }

    const lbeta = this.lnGamma(a) + this.lnGamma(b) - this.lnGamma(a + b);
    const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lbeta) / a;

    const epsilon = 1e-15;
    let f = 1.0, c = 1.0, d = 0.0;
    let h = 1.0;

    for (let m = 1; m <= 150; m++) {
      const m2 = 2 * m;
      
      // Even term
      const d2m = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
      d = 1.0 + d2m * d;
      if (Math.abs(d) < epsilon) d = epsilon;
      d = 1.0 / d;
      c = 1.0 + d2m / c;
      if (Math.abs(c) < epsilon) c = epsilon;
      let delta = c * d;
      h *= delta;

      // Odd term
      const d2m1 = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
      d = 1.0 + d2m1 * d;
      if (Math.abs(d) < epsilon) d = epsilon;
      d = 1.0 / d;
      c = 1.0 + d2m1 / c;
      if (Math.abs(c) < epsilon) c = epsilon;
      delta = c * d;
      h *= delta;

      if (Math.abs(delta - 1.0) < epsilon) break;
    }

    return front * h;
  },

  // Error Function (erf) approximation (Abramowitz & Stegun)
  erf(x) {
    const sign = x < 0 ? -1 : 1;
    const absX = Math.abs(x);
    
    const p = 0.3275911;
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    
    const t = 1.0 / (1.0 + p * absX);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
    
    return sign * y;
  },

  // Standard Normal Cumulative Distribution Function Phi(z)
  normalCDF(z) {
    return 0.5 * (1.0 + this.erf(z / Math.sqrt(2.0)));
  },

  // Two-tailed p-value for a given t-statistic and degrees of freedom (df)
  tDistPValue(t, df) {
    if (df <= 0) return 1.0;
    const x = df / (df + t * t);
    return this.betaInc(x, df / 2.0, 0.5);
  },

  // Right-tailed p-value for an F-statistic with df1 and df2
  fDistPValue(f, df1, df2) {
    if (df1 <= 0 || df2 <= 0 || f <= 0) return 1.0;
    const x = df2 / (df2 + df1 * f);
    return this.betaInc(x, df2 / 2.0, df1 / 2.0);
  },

  // Critical t-value for two-tailed test with df and alpha (default 0.05)
  getCriticalT(df, alpha = 0.05) {
    if (df <= 0) return 0;
    const target = 1.0 - alpha / 2.0;
    let low = 0.0, high = 100.0, mid = 0.0;
    
    // Bisection search
    for (let iter = 0; iter < 80; iter++) {
      mid = (low + high) / 2.0;
      const x = df / (df + mid * mid);
      const p = 1.0 - 0.5 * this.betaInc(x, df / 2.0, 0.5);
      if (p < target) {
        low = mid;
      } else {
        high = mid;
      }
      if (high - low < 1e-7) break;
    }
    return mid;
  },

  // Critical r-value based on sample size N and alpha (default 0.05)
  getCriticalR(n, alpha = 0.05) {
    const df = n - 2;
    if (df <= 0) return 1.0;
    const tCrit = this.getCriticalT(df, alpha);
    return tCrit / Math.sqrt(df + tCrit * tCrit);
  },

  // --- Core Analyses ---

  // Pearson Correlation Coefficient between two arrays
  pearsonCorrelation(arr1, arr2) {
    const n = arr1.length;
    if (n !== arr2.length || n === 0) return { r: 0, t: 0, p: 1 };
    
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    for (let i = 0; i < n; i++) {
      const x = arr1[i];
      const y = arr2[i];
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
      sumY2 += y * y;
    }
    
    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    
    if (denominator === 0) return { r: 0, t: 0, p: 1 };
    
    const r = numerator / denominator;
    const df = n - 2;
    const t = df > 0 && Math.abs(r) < 1 ? r * Math.sqrt(df / (1 - r * r)) : 999;
    const p = df > 0 ? this.tDistPValue(Math.abs(t), df) : 1.0;
    
    return { r, t, p };
  },

  // Cronbach's Alpha for a matrix of size N (respondents) x K (items)
  cronbachAlpha(matrix) {
    const n = matrix.length; // Number of respondents
    if (n === 0) return 0;
    const k = matrix[0].length; // Number of items
    if (k <= 1) return 0;

    // 1. Variance of each item
    const itemVariances = [];
    for (let col = 0; col < k; col++) {
      const itemScores = [];
      for (let row = 0; row < n; row++) {
        itemScores.push(matrix[row][col]);
      }
      itemVariances.push(this.variance(itemScores, true));
    }
    const sumItemVariances = this.sum(itemVariances);

    // 2. Variance of total scores
    const totalScores = [];
    for (let row = 0; row < n; row++) {
      let rowSum = 0;
      for (let col = 0; col < k; col++) {
        rowSum += matrix[row][col];
      }
      totalScores.push(rowSum);
    }
    const totalVariance = this.variance(totalScores, true);

    if (totalVariance === 0) return 0;

    // Cronbach's Alpha formula
    const alpha = (k / (k - 1)) * (1 - sumItemVariances / totalVariance);
    return alpha;
  },

  // Uji Validitas: Pearson correlation for each item against the variable total sum
  itemValidity(matrix, alpha = 0.05) {
    const n = matrix.length;
    if (n === 0) return [];
    const k = matrix[0].length;
    
    // Calculate total score for each respondent
    const totals = [];
    for (let i = 0; i < n; i++) {
      totals.push(this.sum(matrix[i]));
    }
    
    const rTabel = this.getCriticalR(n, alpha);
    const results = [];
    
    for (let col = 0; col < k; col++) {
      const itemScores = [];
      for (let row = 0; row < n; row++) {
        itemScores.push(matrix[row][col]);
      }
      
      const { r, t, p } = this.pearsonCorrelation(itemScores, totals);
      results.push({
        itemIndex: col + 1,
        rHitung: r,
        rTabel: rTabel,
        isValid: Math.abs(r) > rTabel && r > 0,
        pValue: p
      });
    }
    
    return results;
  },

  // Uji Normalitas: Kolmogorov-Smirnov Test for standard residuals
  kolmogorovSmirnovResiduals(residuals) {
    const n = residuals.length;
    if (n === 0) return { dStat: 0, pValue: 1.0, isNormal: true };
    
    const avg = this.mean(residuals);
    const sd = this.stdDev(residuals, true);
    
    if (sd === 0) return { dStat: 0, pValue: 1.0, isNormal: true };
    
    // 1. Standardize residuals: Z_i = (e_i - mean) / sd
    const zScores = residuals.map(e => (e - avg) / sd);
    
    // 2. Sort Z-scores in ascending order
    zScores.sort((a, b) => a - b);
    
    // 3. Compute D statistic
    let dMax = 0;
    for (let i = 0; i < n; i++) {
      const z = zScores[i];
      const fnEmpirical = (i + 1) / n;
      const fnEmpiricalPrev = i / n;
      const fnTheoretical = this.normalCDF(z);
      
      const dPlus = Math.abs(fnEmpirical - fnTheoretical);
      const dMinus = Math.abs(fnTheoretical - fnEmpiricalPrev);
      
      if (dPlus > dMax) dMax = dPlus;
      if (dMinus > dMax) dMax = dMinus;
    }
    
    // 4. Estimate p-value using asymptotic Kolmogorov distribution
    // L = D * (sqrt(n) + 0.12 + 0.11/sqrt(n))
    const L = dMax * (Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n));
    
    // Sum series for Kolmogorov distribution Q(L) = 2 * sum_{j=1..inf} (-1)^{j-1} * exp(-2 * j^2 * L^2)
    let pValue = 0;
    if (L < 0.2) {
      pValue = 1.0;
    } else {
      let sum = 0;
      for (let j = 1; j <= 20; j++) {
        const term = Math.pow(-1, j - 1) * Math.exp(-2 * j * j * L * L);
        sum += term;
      }
      pValue = 2.0 * sum;
      if (pValue > 1.0) pValue = 1.0;
      if (pValue < 0.0) pValue = 0.0;
    }
    
    // Lilliefors adjustment (Lilliefors critical value is smaller than KS, meaning it is more strict)
    // For a rough simulation, we check the p-value.
    
    return {
      dStat: dMax,
      pValue: pValue,
      isNormal: pValue > 0.05
    };
  },

  // Uji Linearitas (ANOVA: Linearity & Deviation from Linearity)
  anovaLinearity(independent, dependent) {
    const n = independent.length;
    if (n !== dependent.length || n <= 2) return null;
    
    // 1. Group dependent values (Y) by independent values (X)
    const groups = {};
    for (let i = 0; i < n; i++) {
      const x = independent[i];
      const y = dependent[i];
      if (!groups[x]) groups[x] = [];
      groups[x].push(y);
    }
    
    const uniqueX = Object.keys(groups).map(Number).sort((a, b) => a - b);
    const c = uniqueX.length; // number of groups
    
    if (c <= 2 || c === n) {
      // Too few unique X values or every X is unique (no replication to test deviation)
      // We can fallback or provide regression, but we still compute what we can.
    }
    
    // 2. Calculate means
    const meanYTotal = this.mean(dependent);
    const meanXTotal = this.mean(independent);
    
    // 3. Sum of Squares Total (SST)
    let ssTotal = 0;
    for (let i = 0; i < n; i++) {
      ssTotal += Math.pow(dependent[i] - meanYTotal, 2);
    }
    
    // 4. Sum of Squares Between Groups (SS_Between)
    let ssBetween = 0;
    const groupMeans = {};
    const groupCounts = {};
    
    for (const x of uniqueX) {
      const yValues = groups[x];
      const meanYGroup = this.mean(yValues);
      groupMeans[x] = meanYGroup;
      groupCounts[x] = yValues.length;
      ssBetween += yValues.length * Math.pow(meanYGroup - meanYTotal, 2);
    }
    
    // 5. Sum of Squares Within Groups (SS_Within / Error)
    const ssWithin = ssTotal - ssBetween;
    
    // 6. Sum of Squares Linear Regression (SS_Regression)
    let sumCovariance = 0;
    let sumVarianceX = 0;
    for (let i = 0; i < n; i++) {
      sumCovariance += (independent[i] - meanXTotal) * (dependent[i] - meanYTotal);
      sumVarianceX += Math.pow(independent[i] - meanXTotal, 2);
    }
    
    const slope = sumVarianceX === 0 ? 0 : sumCovariance / sumVarianceX;
    const ssRegression = slope * slope * sumVarianceX;
    
    // 7. Sum of Squares Deviation from Linearity (SS_Deviation)
    let ssDeviation = ssBetween - ssRegression;
    if (ssDeviation < 0) ssDeviation = 0; // Handle floating point inaccuracies
    
    // 8. Degrees of Freedom
    const dfTotal = n - 1;
    const dfBetween = c - 1;
    const dfWithin = n - c;
    const dfRegression = 1;
    const dfDeviation = c - 2;
    
    // 9. Mean Squares (MS)
    const msBetween = dfBetween > 0 ? ssBetween / dfBetween : 0;
    const msWithin = dfWithin > 0 ? ssWithin / dfWithin : 0;
    const msRegression = ssRegression / dfRegression;
    const msDeviation = dfDeviation > 0 ? ssDeviation / dfDeviation : 0;
    
    // 10. F-statistics & p-values
    const fLinearity = msWithin > 0 ? msRegression / msWithin : 0;
    const pLinearity = msWithin > 0 ? this.fDistPValue(fLinearity, dfRegression, dfWithin) : 1.0;
    
    let fDeviation = 0;
    let pDeviation = 1.0;
    if (dfDeviation > 0 && msWithin > 0) {
      fDeviation = msDeviation / msWithin;
      pDeviation = this.fDistPValue(fDeviation, dfDeviation, dfWithin);
    }
    
    return {
      ss: { total: ssTotal, between: ssBetween, within: ssWithin, regression: ssRegression, deviation: ssDeviation },
      df: { total: dfTotal, between: dfBetween, within: dfWithin, regression: dfRegression, deviation: dfDeviation },
      ms: { between: msBetween, within: msWithin, regression: msRegression, deviation: msDeviation },
      linearity: { f: fLinearity, p: pLinearity, isSignificant: pLinearity < 0.05 },
      deviation: { f: fDeviation, p: pDeviation, isLinear: pDeviation > 0.05 },
      numGroups: c
    };
  },

  // Multiple Linear Regression: Y = a + b1*X1 + b2*X2
  multipleRegression(x1, x2, y) {
    const n = y.length;
    if (n !== x1.length || n !== x2.length || n <= 3) return null;
    
    // Calculate sums
    let sumX1 = 0, sumX2 = 0, sumY = 0;
    let sumX1Sq = 0, sumX2Sq = 0;
    let sumX1X2 = 0, sumX1Y = 0, sumX2Y = 0, sumYSq = 0;
    
    for (let i = 0; i < n; i++) {
      const vX1 = x1[i];
      const vX2 = x2[i];
      const vY = y[i];
      
      sumX1 += vX1;
      sumX2 += vX2;
      sumY += vY;
      
      sumX1Sq += vX1 * vX1;
      sumX2Sq += vX2 * vX2;
      
      sumX1X2 += vX1 * vX2;
      sumX1Y += vX1 * vY;
      sumX2Y += vX2 * vY;
      sumYSq += vY * vY;
    }
    
    // Set up X^T X matrix (3x3)
    // Row 0: n,       sumX1,     sumX2
    // Row 1: sumX1,   sumX1Sq,   sumX1X2
    // Row 2: sumX2,   sumX1X2,   sumX2Sq
    const A = [
      [n, sumX1, sumX2],
      [sumX1, sumX1Sq, sumX1X2],
      [sumX2, sumX1X2, sumX2Sq]
    ];
    
    // X^T Y vector
    const C = [sumY, sumX1Y, sumX2Y];
    
    // Determinant of A
    const det = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) -
                A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) +
                A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
                
    if (Math.abs(det) < 1e-12) {
      // Multicollinearity or invalid matrix
      return null;
    }
    
    // Inverse matrix (A^-1) elements
    const inv = [
      [
        (A[1][1] * A[2][2] - A[1][2] * A[2][1]) / det,
        (A[0][2] * A[2][1] - A[0][1] * A[2][2]) / det,
        (A[0][1] * A[1][2] - A[0][2] * A[1][1]) / det
      ],
      [
        (A[1][2] * A[2][0] - A[1][0] * A[2][2]) / det,
        (A[0][0] * A[2][2] - A[0][2] * A[2][0]) / det,
        (A[0][2] * A[1][0] - A[0][0] * A[1][2]) / det
      ],
      [
        (A[1][0] * A[2][1] - A[1][1] * A[2][0]) / det,
        (A[0][1] * A[2][0] - A[0][0] * A[2][1]) / det,
        (A[0][0] * A[1][1] - A[0][1] * A[1][0]) / det
      ]
    ];
    
    // Coefficients B = A^-1 * C
    const a = inv[0][0] * C[0] + inv[0][1] * C[1] + inv[0][2] * C[2];
    const b1 = inv[1][0] * C[0] + inv[1][1] * C[1] + inv[1][2] * C[2];
    const b2 = inv[2][0] * C[0] + inv[2][1] * C[1] + inv[2][2] * C[2];
    
    // Residuals and sums of squares
    const residuals = [];
    let ssTotal = 0;
    let ssError = 0;
    const avgY = sumY / n;
    
    for (let i = 0; i < n; i++) {
      const pred = a + b1 * x1[i] + b2 * x2[i];
      const res = y[i] - pred;
      residuals.push(res);
      ssError += res * res;
      ssTotal += Math.pow(y[i] - avgY, 2);
    }
    
    const ssRegression = ssTotal - ssError;
    const rSquare = ssTotal > 0 ? ssRegression / ssTotal : 0;
    
    // Degrees of Freedom
    const dfRegression = 2; // two predictors
    const dfError = n - 3;   // n - k - 1
    const dfTotal = n - 1;
    
    // Mean Squares
    const msRegression = ssRegression / dfRegression;
    const msError = dfError > 0 ? ssError / dfError : 0;
    const seRegression = Math.sqrt(msError); // Standard Error of Estimate
    
    // F-statistic
    const fVal = msError > 0 ? msRegression / msError : 0;
    const pValF = this.fDistPValue(fVal, dfRegression, dfError);
    
    // Adjusted R Square
    const adjRSquare = dfError > 0 ? 1.0 - (ssError / dfError) / (ssTotal / dfTotal) : 0;
    
    // Standard Errors of coefficients
    // SE(coeff) = s_e * sqrt(inv[i][i])
    const seA = seRegression * Math.sqrt(inv[0][0]);
    const seB1 = seRegression * Math.sqrt(inv[1][1]);
    const seB2 = seRegression * Math.sqrt(inv[2][2]);
    
    // t-statistics
    const tA = seA > 0 ? a / seA : 0;
    const tB1 = seB1 > 0 ? b1 / seB1 : 0;
    const tB2 = seB2 > 0 ? b2 / seB2 : 0;
    
    // p-values for coefficients
    const pA = this.tDistPValue(Math.abs(tA), dfError);
    const pB1 = this.tDistPValue(Math.abs(tB1), dfError);
    const pB2 = this.tDistPValue(Math.abs(tB2), dfError);
    
    // Standardized coefficients (Beta)
    // Beta = b * sd(X) / sd(Y)
    const sdX1 = this.stdDev(x1, true);
    const sdX2 = this.stdDev(x2, true);
    const sdY = this.stdDev(y, true);
    
    const beta1 = sdY > 0 ? b1 * sdX1 / sdY : 0;
    const beta2 = sdY > 0 ? b2 * sdX2 / sdY : 0;
    
    return {
      coefficients: {
        a: { val: a, se: seA, t: tA, p: pA },
        b1: { val: b1, se: seB1, t: tB1, p: pB1, beta: beta1 },
        b2: { val: b2, se: seB2, t: tB2, p: pB2, beta: beta2 }
      },
      anova: {
        ss: { regression: ssRegression, error: ssError, total: ssTotal },
        df: { regression: dfRegression, error: dfError, total: dfTotal },
        ms: { regression: msRegression, error: msError },
        f: fVal,
        p: pValF
      },
      rSquare: rSquare,
      adjRSquare: adjRSquare,
      seRegression: seRegression,
      residuals: residuals
    };
  },

  // --- Score Categorization Methods ---
  
  // Categorize standard Likert sum scores based on Theoretical limits (Ideal Norm)
  // minItemVal (usually 1), maxItemVal (usually 5)
  categorizeTheoretical(score, numItems, minItemVal = 1, maxItemVal = 5) {
    const minScore = numItems * minItemVal;
    const maxScore = numItems * maxItemVal;
    
    // Ideal mean and std dev
    const idealMean = (minScore + maxScore) / 2;
    const idealSD = (maxScore - minScore) / 6;
    
    // Low: Score < idealMean - 1*idealSD
    // Med: idealMean - 1*idealSD <= Score <= idealMean + 1*idealSD
    // High: Score > idealMean + 1*idealSD
    const cutoffLow = idealMean - idealSD;
    const cutoffHigh = idealMean + idealSD;
    
    if (score < cutoffLow) return { category: 'Rendah', range: `< ${cutoffLow.toFixed(2)}` };
    if (score > cutoffHigh) return { category: 'Tinggi', range: `> ${cutoffHigh.toFixed(2)}` };
    return { category: 'Sedang', range: `${cutoffLow.toFixed(2)} - ${cutoffHigh.toFixed(2)}` };
  },

  // Categorize based on Empirical data distributions
  categorizeEmpirical(score, scoresArray) {
    const avg = this.mean(scoresArray);
    const sd = this.stdDev(scoresArray, true);
    
    const cutoffLow = avg - sd;
    const cutoffHigh = avg + sd;
    
    if (score < cutoffLow) return { category: 'Rendah', range: `< ${cutoffLow.toFixed(2)}` };
    if (score > cutoffHigh) return { category: 'Tinggi', range: `> ${cutoffHigh.toFixed(2)}` };
    return { category: 'Sedang', range: `${cutoffLow.toFixed(2)} - ${cutoffHigh.toFixed(2)}` };
  },

  // --- Crosstabs & Breakdown ---
  
  calculateCrosstab(demographics, variables, varIndex) {
    // demographics: array of objects like { gender: 'Laki-laki', ageGroup: '17-25' }
    // variables: array of arrays, representing variable sums for each respondent
    // varIndex: index of target variable (0 for X1, 1 for X2, 2 for Y)
    
    const results = {
      gender: {},
      age: {}
    };
    
    for (let i = 0; i < demographics.length; i++) {
      const demo = demographics[i];
      const val = variables[i][varIndex];
      
      // Gender breakdown
      const g = demo.gender || 'Tidak Diketahui';
      if (!results.gender[g]) results.gender[g] = [];
      results.gender[g].push(val);
      
      // Age breakdown
      const a = demo.ageGroup || 'Tidak Diketahui';
      if (!results.age[a]) results.age[a] = [];
      results.age[a].push(val);
    }
    
    // Compute stats for gender
    const genderStats = {};
    for (const key in results.gender) {
      const arr = results.gender[key];
      genderStats[key] = {
        count: arr.length,
        mean: this.mean(arr),
        sd: this.stdDev(arr, true),
        min: this.min(arr),
        max: this.max(arr)
      };
    }
    
    // Compute stats for age
    const ageStats = {};
    for (const key in results.age) {
      const arr = results.age[key];
      ageStats[key] = {
        count: arr.length,
        mean: this.mean(arr),
        sd: this.stdDev(arr, true),
        min: this.min(arr),
        max: this.max(arr)
      };
    }
    
    return { gender: genderStats, age: ageStats };
  }
};
