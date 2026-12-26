export default function RouteLoading() {
  return (
    <div aria-busy="true" aria-label="Loading page" className="route-bento-grid route-loading-grid">
      <div className="route-loading-panel route-span-full"><span /><i /></div>
      <div className="route-loading-panel route-span-2"><span /><i /><i /><i /></div>
      <div className="route-loading-panel route-span-2"><span /><i /><i /></div>
      <div className="route-loading-panel route-span-2"><span /><i /><i /><i /></div>
      <div className="route-loading-panel route-span-2"><span /><i /><i /></div>
    </div>
  );
}
