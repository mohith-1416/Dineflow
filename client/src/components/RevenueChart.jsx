import { formatCurrency } from '../utils/currency'

function getPoint(value, index, count, maxValue) {
  const x = 52 + (index * 548) / (count - 1)
  const y = 151 - (value / maxValue) * 126
  return { x, y }
}

function linePath(points) {
  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`
    const previous = points[index - 1]
    const middleX = (previous.x + point.x) / 2
    const middleY = (previous.y + point.y) / 2
    return `${path} Q ${previous.x} ${previous.y} ${middleX} ${middleY}`
  }, '') + ` T ${points.at(-1).x} ${points.at(-1).y}`
}

export default function RevenueChart({ data }) {
  const chartData = data.length ? data : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ day, current: 0, previous: 0 }))
  const maxDataValue = Math.max(1000, ...chartData.flatMap((item) => [item.current || 0, item.previous || 0]))
  const maxValue = Math.ceil(maxDataValue / 1000) * 1000
  const currentPoints = chartData.map((item, index) => getPoint(item.current || 0, index, chartData.length, maxValue))
  const previousPoints = chartData.map((item, index) => getPoint(item.previous || 0, index, chartData.length, maxValue))
  const currentLine = linePath(currentPoints)
  const previousLine = linePath(previousPoints)
  const currentArea = `${currentLine} L ${currentPoints.at(-1).x} 153 L ${currentPoints[0].x} 153 Z`

  return (
    <div className="revenue-chart">
      <svg viewBox="0 0 640 190" role="img" aria-label="Revenue compared with last week, Monday through Sunday">
        <defs>
          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#92c957" stopOpacity=".2" />
            <stop offset="100%" stopColor="#92c957" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 67, 109, 151].map((y, index) => (
          <g key={y}>
            <line x1="43" y1={y} x2="614" y2={y} stroke="#eeefea" strokeDasharray="3 5" />
            <text x="0" y={y + 3} fill="#969b91" fontSize="10">
              {`₹${Math.round(maxValue * (3 - index) / 3 / 100) / 10}k`}
            </text>
          </g>
        ))}
        <path d={currentArea} fill="url(#revenueFill)" />
        <path d={previousLine} fill="none" stroke="#d7dcd1" strokeWidth="2" strokeDasharray="5 5" />
        <path d={currentLine} fill="none" stroke="#6b9f3f" strokeWidth="2.5" />
        {currentPoints.map((point, index) => (
          <g key={chartData[index].day}>
            <circle cx={point.x} cy={point.y} r="3" fill="#6b9f3f" stroke="white" strokeWidth="2" />
            <title>{`${chartData[index].day}: ${formatCurrency(chartData[index].current)}`}</title>
          </g>
        ))}
        {chartData.map((item, index) => (
          <text key={item.day} x={currentPoints[index].x} y="179" fill="#969b91" fontSize="10" textAnchor="middle">
            {item.day}
          </text>
        ))}
      </svg>
    </div>
  )
}
