// Pure helper functions for FIC Training Fee offer auto-calculation and formatting

export const parseFeeAmount = (feeStr = '') => {
  const s = String(feeStr || '').trim();
  if (!s) return 0;
  if (/^\s*no\s*fee/i.test(s) || /\bfree\b/i.test(s)) return 0;
  const match = s.match(/[\d,]+(?:\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0].replace(/,/g, ''));
  return Number.isFinite(num) && num >= 100 ? num : 0;
};

export const extractOfferPercent = (labelOrPct = '') => {
  const s = String(labelOrPct || '').trim();
  if (!s) return null;
  const pctMatch = s.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    const p = Number(pctMatch[1]);
    return Number.isFinite(p) && p > 0 && p < 100 ? p : null;
  }
  const bareMatch = s.match(/^(\d+(?:\.\d+)?)$/);
  if (bareMatch) {
    const p = Number(bareMatch[1]);
    return Number.isFinite(p) && p > 0 && p <= 95 ? p : null;
  }
  return null;
};

export const formatDiscountedFee = (amountNum, baseFeeStr = '') => {
  const rounded = Math.round(Number(amountNum) || 0);
  if (rounded <= 0) return '';
  const formatted = rounded.toLocaleString('en-IN');
  const baseTrim = String(baseFeeStr || '').trim();
  if (/rs\.?$/i.test(baseTrim)) return `${formatted} Rs`;
  if (/^₹/.test(baseTrim)) return `₹${formatted}`;
  return formatted;
};

export const computeOfferFromLabel = (baseFeeStr, labelOrPct) => {
  const baseNum = parseFeeAmount(baseFeeStr);
  const pct = extractOfferPercent(labelOrPct);
  if (!baseNum || !pct) return null;
  const offerNum = Math.round(baseNum * (1 - pct / 100));
  if (offerNum <= 0) return null;
  return {
    baseNum,
    pct,
    offerNum,
    savingsNum: baseNum - offerNum,
    formattedOfferFee: formatDiscountedFee(offerNum, baseFeeStr)
  };
};

export const computeDiscountSummary = (baseFeeStr, offerFeeStr) => {
  const baseNum = parseFeeAmount(baseFeeStr);
  const offerNum = parseFeeAmount(offerFeeStr);
  if (!baseNum || !offerNum || offerNum >= baseNum) return null;
  const savingsNum = baseNum - offerNum;
  const pct = Math.round((savingsNum / baseNum) * 100);
  return {
    baseNum,
    offerNum,
    savingsNum,
    pct,
    suggestedBadge: pct > 0 && pct < 100 ? `${pct}% OFF` : ''
  };
};
