export function BalanceChart({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const width = 320;
  const height = 132;
  const max = Math.max(...values);
  const step = width / (values.length - 1);
  const yOf = (value: number) => height - 10 - (value / (max || 1)) * (height - 24);
  const line = values.map((value, index) => `${index * step},${yOf(value)}`).join(' ');
  const area = `0,${height} ${line} ${width},${height}`;
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Как убывает долг">
      <polygon points={area} fill={color} opacity="0.16" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function PaymentChart({
  rows,
}: {
  rows: { label: string; interest: number; principal: number }[];
}) {
  const max = Math.max(...rows.map((row) => row.interest + row.principal), 1);
  return (
    <div className="bars" role="img" aria-label="Из чего состоит платёж">
      {rows.map((row) => {
        const total = row.interest + row.principal;
        return (
          <div className="bar-col" key={row.label}>
            <div className="bar" style={{ height: `${Math.max(8, (total / max) * 96)}px` }}>
              <span className="bar-principal" style={{ flex: row.principal }} />
              <span className="bar-interest" style={{ flex: row.interest }} />
            </div>
            <span>{row.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ShareBar({ parts }: { parts: { name: string; value: number; color: string }[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
  return (
    <div className="share" role="img" aria-label="Доля каждого кредита">
      {parts.map((part) => (
        <span key={part.name} style={{ width: `${(part.value / total) * 100}%`, background: part.color }} />
      ))}
    </div>
  );
}
