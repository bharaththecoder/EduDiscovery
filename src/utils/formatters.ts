/**
 * Shared formatting, eligibility, and clipboard utilities for Indian counseling data.
 */

/** Format an annual INR rupee fee amount with Indian digit grouping (e.g. ₹70,000). */
export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/** Format an annual package amount in INR as Lakhs Per Annum (e.g. ₹6.5 LPA). */
export function formatLPA(amount: number, fallback = 500000): string {
  const value = amount > 0 ? amount : fallback;
  return `₹${(value / 100000).toFixed(1)} LPA`;
}

/** Format an EAPCET rank integer with Indian digit grouping and optional `#` prefix. */
export function formatRank(rank: number, withHash = false): string {
  const formatted = Math.round(rank).toLocaleString('en-IN');
  return withHash ? `#${formatted}` : formatted;
}

/** Returns true if a reservation category qualifies for AP JVD 100% fee reimbursement. */
export function isJvdEligibleCategory(category: string): boolean {
  const cat = category.toUpperCase();
  return (
    cat.includes('SC') ||
    cat.includes('ST') ||
    cat.includes('BC') ||
    cat.includes('EWS')
  );
}

/** Copy text to clipboard cleanly with legacy textarea fallback for older WebViews. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textArea);
    return ok;
  } catch {
    return false;
  }
}
