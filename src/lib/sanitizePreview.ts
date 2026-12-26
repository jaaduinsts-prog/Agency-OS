/**
 * Validates that a dynamic URL uses http: or https: before rendering in href.
 */
export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Wraps HTML for preview inside an isolated sandboxed iframe (without allow-same-origin)
 * so generated client scripts cannot access AgencyOS's localStorage/GitHub token,
 * while still providing an in-memory localStorage shim so interactive confirmation
 * passes inside the previewed website work cleanly.
 */
export function wrapPreviewHtml(rawHtml: string): string {
  const shim = `<script>(function(){try{var t='__test__';window.localStorage.setItem(t,t);window.localStorage.removeItem(t);}catch(e){var store={};var mem={getItem:function(k){return Object.prototype.hasOwnProperty.call(store,k)?store[k]:null;},setItem:function(k,v){store[k]=String(v);},removeItem:function(k){delete store[k];},clear:function(){store={};},key:function(i){return Object.keys(store)[i]||null;}};Object.defineProperty(mem,'length',{get:function(){return Object.keys(store).length;}});try{Object.defineProperty(window,'localStorage',{value:mem,configurable:true});}catch(_){}}})();</script>`;

  if (!rawHtml) return '';
  if (/<head[\s>]/i.test(rawHtml)) {
    return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${shim}`);
  }
  return `${shim}${rawHtml}`;
}

export function formatRelativeDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
