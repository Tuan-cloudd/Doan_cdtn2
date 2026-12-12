const numberFormat = new Intl.NumberFormat('vi-VN');
const chartWidth = 760;
const chartHeight = 280;
const chartPadding = { top: 20, right: 18, bottom: 42, left: 52 };
const chartColors = {
  approved: '#10b981',
  pending: '#f59e0b',
  rejected: '#f43f5e',
  archived: '#94a3b8',
  user: '#2563eb',
  admin: '#8b5cf6'
};

function monthLabel(value) {
  const [year, month] = value.split('-').map(Number);
  return `${String(month).padStart(2, '0')}/${String(year).slice(-2)}`;
}

function sampleLabelIndexes(length) {
  const interval = Math.max(1, Math.ceil(length / 12));
  return Array.from({ length }, (_, index) => index)
    .filter((index) => index % interval === 0 || index === length - 1);
}

function ChartCard({ title, description, children, className = '' }) {
  return <section className={`card min-w-0 p-5 sm:p-6 ${className}`}>
    <h3 className="font-extrabold text-ink">{title}</h3>
    {description && <p className="mt-1 text-xs text-muted">{description}</p>}
    {children}
  </section>;
}

export function ActivityLineChart({ data, series }) {
  const innerWidth = chartWidth - chartPadding.left - chartPadding.right;
  const innerHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const maximum = Math.max(1, ...data.flatMap((item) => series.map(({ key }) => item[key])));
  const labels = sampleLabelIndexes(data.length);
  const x = (index) => chartPadding.left + (data.length < 2 ? innerWidth / 2 : index * innerWidth / (data.length - 1));
  const y = (value) => chartPadding.top + innerHeight - value / maximum * innerHeight;

  return <ChartCard title="Tài khoản và tài liệu mới" description="Số lượng phát sinh theo từng tháng">
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
      {series.map((item) => <span className="inline-flex items-center gap-2 text-xs text-muted" key={item.key}>
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        {item.label}
      </span>)}
    </div>
    <svg className="mt-3 w-full overflow-visible" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label="Biểu đồ đường số tài khoản và tài liệu mới theo tháng">
      <title>Hoạt động người dùng và tài liệu mới theo tháng</title>
      {[0, 1, 2, 3, 4].map((tick) => {
        const value = maximum * tick / 4;
        const tickY = y(value);
        return <g key={tick}>
          <line x1={chartPadding.left} x2={chartWidth - chartPadding.right} y1={tickY} y2={tickY} stroke="#e2e8f0" strokeDasharray={tick === 0 ? undefined : '4 5'} />
          <text x={chartPadding.left - 10} y={tickY + 4} textAnchor="end" fill="#64748b" fontSize="11">{numberFormat.format(Math.round(value))}</text>
        </g>;
      })}
      {series.map((item) => {
        const points = data.map((month, index) => `${x(index)},${y(month[item.key])}`);
        return <g key={item.key}>
          <polyline points={points.join(' ')} fill="none" stroke={item.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {data.map((month, index) => <circle key={month.month} cx={x(index)} cy={y(month[item.key])} r="4" fill="white" stroke={item.color} strokeWidth="2">
            <title>{`${monthLabel(month.month)} · ${item.label}: ${numberFormat.format(month[item.key])}`}</title>
          </circle>)}
        </g>;
      })}
      {labels.map((index) => <text key={data[index].month} x={x(index)} y={chartHeight - 12} textAnchor="middle" fill="#64748b" fontSize="11">{monthLabel(data[index].month)}</text>)}
    </svg>
  </ChartCard>;
}

export function MonthlyDownloadChart({ data }) {
  const innerWidth = chartWidth - chartPadding.left - chartPadding.right;
  const innerHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const maximum = Math.max(1, ...data.map((item) => item.downloads));
  const slotWidth = data.length ? innerWidth / data.length : innerWidth;
  const barWidth = Math.min(34, slotWidth * 0.62);
  const labels = sampleLabelIndexes(data.length);
  const y = (value) => chartPadding.top + innerHeight - value / maximum * innerHeight;

  return <ChartCard title="Lượt tải tài liệu" description="Tổng lượt tải ghi nhận theo tháng">
    <svg className="mt-5 w-full overflow-visible" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label="Biểu đồ cột lượt tải tài liệu theo tháng">
      <title>Lượt tải tài liệu theo tháng</title>
      {[0, 1, 2, 3, 4].map((tick) => {
        const value = maximum * tick / 4;
        const tickY = y(value);
        return <g key={tick}>
          <line x1={chartPadding.left} x2={chartWidth - chartPadding.right} y1={tickY} y2={tickY} stroke="#e2e8f0" strokeDasharray={tick === 0 ? undefined : '4 5'} />
          <text x={chartPadding.left - 10} y={tickY + 4} textAnchor="end" fill="#64748b" fontSize="11">{numberFormat.format(Math.round(value))}</text>
        </g>;
      })}
      {data.map((item, index) => {
        const barHeight = item.downloads / maximum * innerHeight;
        const barX = chartPadding.left + index * slotWidth + (slotWidth - barWidth) / 2;
        const barY = chartPadding.top + innerHeight - barHeight;
        return <g key={item.month}>
          <rect x={barX} y={barY} width={barWidth} height={barHeight} rx="5" fill="#2563eb">
            <title>{`${monthLabel(item.month)}: ${numberFormat.format(item.downloads)} lượt tải`}</title>
          </rect>
          {labels.includes(index) && <text x={barX + barWidth / 2} y={chartHeight - 12} textAnchor="middle" fill="#64748b" fontSize="11">{monthLabel(item.month)}</text>}
        </g>;
      })}
    </svg>
  </ChartCard>;
}

export function DistributionPieChart({ title, entries, description }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  let offset = 0;

  return <ChartCard title={title} description={description}>
    <div className="mt-5 flex flex-wrap items-center justify-center gap-6 sm:justify-start">
      <svg className="h-36 w-36 shrink-0" viewBox="0 0 140 140" role="img" aria-label={`Biểu đồ tròn ${title.toLocaleLowerCase('vi')}`}>
        <title>{title}</title>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="20" />
        {total > 0 && entries.filter((item) => item.count > 0).map((item) => {
          const segment = item.count / total * circumference;
          const segmentOffset = offset;
          offset += segment;
          return <circle
            key={item.label}
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={item.color}
            strokeWidth="20"
            strokeDasharray={`${segment} ${circumference - segment}`}
            strokeDashoffset={-segmentOffset}
            transform="rotate(-90 70 70)"
          >
            <title>{`${item.label}: ${numberFormat.format(item.count)}`}</title>
          </circle>;
        })}
        <text x="70" y="67" textAnchor="middle" fill="#0f172a" fontSize="22" fontWeight="800">{numberFormat.format(total)}</text>
        <text x="70" y="86" textAnchor="middle" fill="#64748b" fontSize="10">Tổng số</text>
      </svg>
      <ul className="min-w-[150px] flex-1 space-y-3">
        {entries.map((item) => <li className="flex items-center justify-between gap-3 text-sm" key={item.label}>
          <span className="inline-flex min-w-0 items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="truncate">{item.label}</span>
          </span>
          <strong className="text-ink">{numberFormat.format(item.count)}</strong>
        </li>)}
      </ul>
    </div>
  </ChartCard>;
}

export function SubjectBarChart({ entries }) {
  const maximum = Math.max(1, ...entries.map((item) => item.count));

  return <ChartCard title="Môn học có nhiều tài liệu" description="Top môn học theo số tài liệu đã duyệt">
    {entries.length
      ? <ul className="mt-5 space-y-4">
        {entries.map((item) => <li key={item.subject}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-slate-600" title={item.subject}>{item.subject}</span>
            <strong className="shrink-0 text-ink">{numberFormat.format(item.count)}</strong>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${item.count / maximum * 100}%` }} />
          </div>
        </li>)}
      </ul>
      : <p className="py-10 text-center text-sm text-muted">Chưa có dữ liệu môn học.</p>}
  </ChartCard>;
}

export const documentStatusLabels = {
  approved: 'Đã duyệt',
  pending: 'Chờ duyệt',
  rejected: 'Từ chối',
  archived: 'Lưu trữ'
};

export const userRoleLabels = {
  user: 'Người dùng',
  admin: 'Quản trị viên'
};

export function getStatusChartEntries(statuses) {
  return statuses.map(({ status, count }) => ({
    label: documentStatusLabels[status] || status,
    count,
    color: chartColors[status] || '#64748b'
  }));
}

export function getRoleChartEntries(roles) {
  return roles.map(({ role, count }) => ({
    label: userRoleLabels[role] || role,
    count,
    color: chartColors[role] || '#64748b'
  }));
}
