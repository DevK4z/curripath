import type { GraphView, NodeState } from '../../engine/graph';

const COLOR: Record<NodeState, string | undefined> = { new: undefined, waiting: '#eab308', visited: '#22c55e', current: '#f43f5e', looking: '#3b82f6' };
const R = 19;

export function GraphViz({ view }: { view: GraphView }) {
  const byId = new Map(view.nodes.map(n => [n.id, n]));
  const states = new Set(view.nodes.map(n => n.state));
  return <section data-var={view.name} className="p-4 w-full min-w-0" aria-label={`Đồ thị ${view.name}`}>
    <div className="flex flex-wrap items-baseline gap-x-3 mb-1">
      <h3 className="text-base font-semibold">Đồ thị <span className="font-mono text-[var(--accent)]">{view.name}</span></h3>
      <span className="text-xs text-[var(--text-secondary)]">{view.nodes.length} đỉnh · {view.edges.length} cạnh</span>
    </div>
    <div className="overflow-x-auto">
      <svg width={view.width} height={view.height} className="block mx-auto overflow-visible" role="img" aria-label={view.nodes.map(n => `đỉnh ${n.id}${n.state === 'current' ? ' đang xét' : ''}`).join(', ')}>
        <defs>{['var(--text-secondary)', '#3b82f6'].map((color, i) => <marker key={i} id={`graph-arrow-${i}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={color} /></marker>)}</defs>
        {view.edges.map(edge => {
          const a = byId.get(edge.from)!, b = byId.get(edge.to)!;
          if (a === b) return <circle key={`${edge.from}-${edge.to}`} cx={a.x} cy={a.y - R - 6} r={9} fill="none" stroke="var(--text-secondary)" strokeWidth="1.6" />;
          const d = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, gap = edge.directed ? R + 3 : R;
          return <g key={`${edge.from}-${edge.to}`}>
            <line x1={a.x + ux * R} y1={a.y + uy * R} x2={b.x - ux * gap} y2={b.y - uy * gap} stroke={edge.active ? '#3b82f6' : 'var(--text-secondary)'} strokeOpacity={edge.active ? 1 : 0.55} strokeWidth={edge.active ? 4 : 1.8} markerEnd={edge.directed ? `url(#graph-arrow-${edge.active ? 1 : 0})` : undefined} />
            {edge.weight !== undefined && <text x={(a.x + b.x) / 2 - uy * 9} y={(a.y + b.y) / 2 + ux * 9 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">{String(edge.weight)}</text>}
          </g>;
        })}
        {view.nodes.map(node => {
          const color = COLOR[node.state];
          return <g key={node.id}>
            <circle cx={node.x} cy={node.y} r={R} fill={color ? `color-mix(in srgb, ${color} 22%, var(--bg-panel))` : 'var(--bg-panel)'} stroke={color ?? 'var(--text-secondary)'} strokeWidth={node.state === 'current' ? 4 : 2} style={{ transition: 'fill .3s, stroke .3s' }} />
            <text x={node.x} y={node.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fontFamily="ui-monospace,monospace" fill="var(--text-primary)">{node.id}</text>
            {node.note && <text x={node.x} y={node.y + R + 13} textAnchor="middle" fontSize="10" fontFamily="ui-monospace,monospace" fill="var(--text-secondary)">{node.note}</text>}
          </g>;
        })}
      </svg>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-[var(--text-secondary)]" aria-label="Chú thích màu">
      {([['current', 'đỉnh đang xét'], ['looking', 'đỉnh kề đang xem'], ['waiting', `đang chờ trong ${view.queue ?? 'hàng đợi'}`], ['visited', `đã thăm${view.marks ? ` (theo ${view.marks})` : ''}`]] as const)
        .filter(([s]) => states.has(s)).map(([s, label]) => <span key={s}><b style={{ color: COLOR[s] }}>●</b> {label}</span>)}
      <span>○ chưa tới</span>
    </div>
  </section>;
}
