import { useState, useEffect } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
  ReferenceLine, Area, AreaChart, ComposedChart
} from 'recharts';
import api from '../../utils/api';

const COLORS = ['#4f8ef7', '#22c55e', '#f59e0b', '#ef4444', '#a855f7'];
const TS = { background: '#1a1f2e', border: '1px solid #242938', borderRadius: '8px', fontSize: '12px', color: '#e8eaf0' };

// Simple linear regression
function linearRegression(data) {
  const n = data.length;
  if (n < 2) return { slope: 0, intercept: data[0]?.y || 0 };
  const sumX = data.reduce((s, d) => s + d.x, 0);
  const sumY = data.reduce((s, d) => s + d.y, 0);
  const sumXY = data.reduce((s, d) => s + d.x * d.y, 0);
  const sumXX = data.reduce((s, d) => s + d.x * d.x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function buildForecast(dailySeries) {
  if (!dailySeries?.length) return [];
  const points = dailySeries.map((d, i) => ({ x: i, y: parseInt(d.count), date: d.date }));
  const { slope, intercept } = linearRegression(points);

  // Project 7 days forward
  const lastDate = new Date(points[points.length - 1]?.date || Date.now());
  const forecast = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(lastDate);
    d.setDate(d.getDate() + i);
    const predicted = Math.max(0, Math.round(slope * (points.length - 1 + i) + intercept));
    forecast.push({
      date: d.toISOString().slice(0, 10),
      predicted,
      isForecast: true,
    });
  }
  return forecast;
}

function buildHourlyForecast(hourlyByDow) {
  if (!hourlyByDow?.length) return [];
  // Aggregate by hour across all days, weight recent days more
  const hourMap = {};
  for (let h = 0; h < 24; h++) hourMap[h] = { total: 0, count: 0 };
  hourlyByDow.forEach(({ hour, count }) => {
    const h = parseInt(hour);
    hourMap[h].total += parseInt(count);
    hourMap[h].count += 1;
  });
  return Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, '0')}:00`,
    avg: hourMap[h].count > 0 ? Math.round(hourMap[h].total / hourMap[h].count) : 0,
    isPeak: hourMap[h].count > 0 && (hourMap[h].total / hourMap[h].count) > 
      (Object.values(hourMap).reduce((s, v) => s + (v.count > 0 ? v.total / v.count : 0), 0) / 24) * 1.4,
  }));
}
// 1. Add this math helper right before your AdminDashboard component function
const RADIAN = Math.PI / 180;
const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  // Calculates the exact center point inside the donut slice
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  // Only show label if the slice is bigger than 5%
  return percent > 0.05 ? (
    <text 
      x={x} 
      y={y} 
      fill="white" 
      textAnchor="middle" 
      dominantBaseline="central" 
      fontSize="12px" 
      fontWeight="600"
      style={{ textShadow: '0px 1px 2px rgba(0,0,0,0.5)' }} // optional: makes text pop
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  ) : null;
};

// ... existing code ...
export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [forecastData, setForecastData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/analytics'),
      api.get('/analytics/forecast'),
    ]).then(([a, f]) => {
      setData(a.data);
      setForecastData(f.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <span className="spinner" style={{ width: 40, height: 40 }} />
    </div>
  );

  const ov = data?.overview || {};

  // Build combined historical + forecast chart data
  const historicalPoints = (data?.dailyRides || []).map(d => ({
    date: d.date?.slice(5),
    actual: parseInt(d.ride_count),
  }));
  const forecastPoints = buildForecast(forecastData?.dailySeries || []).map(d => ({
    date: d.date?.slice(5),
    forecast: d.predicted,
  }));
  const combinedSeries = [...historicalPoints, ...forecastPoints];
  const forecastStartIdx = historicalPoints.length;

  const hourlyForecast = buildHourlyForecast(forecastData?.hourlyByDow || []);
  const peakHours = hourlyForecast.filter(h => h.isPeak).map(h => h.hour);

  const tabs = ['overview', 'trends', 'forecast'];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: '700' }}>Platform Analytics</h1>
        <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-3)', padding: '4px', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          {tabs.map(t => (
            <button key={t} className={`btn btn-sm ${tab === t ? 'btn-primary' : ''}`}
              style={{ background: tab === t ? 'var(--accent)' : 'transparent', color: tab === t ? '#fff' : 'var(--text-2)', border: 'none' }}
              onClick={() => setTab(t)}>
              {t === 'overview' ? '📊 Overview' : t === 'trends' ? '📈 Trends' : '🔮 Forecast'}
            </button>
          ))}
        </div>
      </div>

      {/* Stats always visible */}
      <div className="grid-4" style={{ marginBottom: '20px' }}>
        {[
          { label: 'Total Rides', value: ov.total_rides || 0, color: 'var(--accent)' },
          { label: 'Completed', value: ov.completed_rides || 0, color: 'var(--green)' },
          { label: 'Active Now', value: ov.active_rides || 0, color: 'var(--orange)' },
          { label: 'Completion Rate', value: ov.total_rides > 0 ? `${((ov.completed_rides / ov.total_rides) * 100).toFixed(1)}%` : '—', color: 'var(--purple)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            
            
            
            <div className="card">
  <div style={{ fontWeight:'600', marginBottom:'16px', fontFamily:'var(--font-display)', fontSize:'15px' }}>Status Breakdown</div>
  
  {data?.statusBreakdown?.length > 0 ? (() => {
    const parsedPieData = data.statusBreakdown.map(item => ({
      ...item,
      count: parseInt(item.count, 10) || 0
    }));

    return (
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={parsedPieData}
            dataKey="count"
            nameKey="status"
            cx="50%" cy="50%"
            outerRadius={75} innerRadius={35}
            labelLine={false} // <-- Removes the weird stray lines
            label={renderCustomizedLabel} // <-- Puts the percentages inside the slices
          >
            {parsedPieData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={TS} />
          {/* Added a margin to push the legend slightly down */}
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} /> 
        </PieChart>
      </ResponsiveContainer>
    );
  })() : (
    <div className="empty-state" style={{ padding:'40px' }}>
      <div className="empty-state-icon">📊</div>
      <div>No ride data yet</div>
    </div>
  )}
</div>

            <div className="card">
              <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Top Destinations</div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={(data?.popularDestinations || []).slice(0, 6)} layout="vertical">
                  <XAxis type="number" tick={{ fill: '#6b7280', fontSize: 10 }} />
                  <YAxis type="category" dataKey="destination" tick={{ fill: '#9ba3b8', fontSize: 10 }} width={110} />
                  <Tooltip contentStyle={TS} />
                  <Bar dataKey="count" name="Rides" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div className="card">
              <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Popular Pickups</div>
              {(data?.popularPickups || []).slice(0, 6).map((p, i) => (
                <div key={p.pickup_location} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: i < 5 ? '1px solid var(--border)' : 'none' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: '700', fontSize: '12px', color: 'var(--text-3)', width: '18px' }}>#{i + 1}</span>
                    <span style={{ fontSize: '13px' }}>{p.pickup_location}</span>
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--accent)' }}>{p.count}</span>
                </div>
              ))}
            </div>

            <div className="card">
              <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Platform Summary</div>
              {[
                { label: 'Unique Passengers', value: ov.unique_passengers || 0 },
                { label: 'Active Drivers', value: ov.unique_drivers || 0 },
                { label: 'Cancelled Rides', value: ov.cancelled_rides || 0 },
                { label: 'Avg Ride Duration', value: ov.avg_ride_duration_min ? `${ov.avg_ride_duration_min} min` : '—' },
              ].map(s => (
                <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-2)' }}>{s.label}</span>
                  <span style={{ fontSize: '14px', fontWeight: '600' }}>{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRENDS TAB */}
      {tab === 'trends' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Daily Ride Volume (Last 14 days)</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data?.dailyRides || []}>
                <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 10 }} tickFormatter={d => d?.slice(5)} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={TS} />
                <Bar dataKey="ride_count" name="Total" fill="#4f8ef7" radius={[4,4,0,0]} />
                <Bar dataKey="completed_count" name="Completed" fill="#22c55e" radius={[4,4,0,0]} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Hourly Demand Pattern (Last 7 days)</div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={data?.hourlyDemand || []}>
                <defs>
                  <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={h => `${h}:00`} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={TS} labelFormatter={h => `${h}:00`} />
                <Area type="monotone" dataKey="ride_count" name="Rides" stroke="#a855f7" fill="url(#demandGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* FORECAST TAB */}
      {tab === 'forecast' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Methodology note */}
          <div style={{ padding: '14px 18px', background: 'var(--accent-dim)', border: '1px solid var(--accent-dim-2)', borderRadius: 'var(--radius)', fontSize: '13px', color: 'var(--text-2)' }}>
            <span style={{ color: 'var(--accent)', fontWeight: '600' }}>🔮 Demand Forecasting</span>
            {' '}— Predictions use Ordinary Least Squares linear regression trained on the last 60 days of daily ride data.
            Peak hours are identified as hours with demand {'>'}40% above the daily average.
            {peakHours.length > 0 && <span> Current peak hours: <b style={{ color: 'var(--text)' }}>{peakHours.slice(0, 4).join(', ')}</b>.</span>}
          </div>

          {/* Combined historical + forecast */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ fontWeight: '600', fontFamily: 'var(--font-display)', fontSize: '15px' }}>7-Day Ride Demand Forecast</div>
              <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 3, background: '#4f8ef7', display: 'inline-block', borderRadius: 2 }} />
                  Historical
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 3, background: '#f59e0b', display: 'inline-block', borderRadius: 2, borderTop: '2px dashed #f59e0b' }} />
                  Forecast
                </span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={combinedSeries}>
                <defs>
                  <linearGradient id="histGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f8ef7" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#4f8ef7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 10 }} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={TS} />
                {forecastStartIdx > 0 && (
                  <ReferenceLine x={combinedSeries[forecastStartIdx - 1]?.date} stroke="#6b7280" strokeDasharray="4 4"
                    label={{ value: 'Today', fill: '#9ba3b8', fontSize: 11, position: 'top' }} />
                )}
                <Area type="monotone" dataKey="actual" name="Actual Rides" stroke="#4f8ef7" fill="url(#histGrad)" strokeWidth={2} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="forecast" name="Forecasted" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 4" dot={{ fill: '#f59e0b', r: 3 }} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Hourly demand forecast */}
          <div className="card">
            <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Expected Hourly Demand (Avg per hour)</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={hourlyForecast}>
                <XAxis dataKey="hour" tick={{ fill: '#6b7280', fontSize: 9 }} interval={2} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={TS} />
                <Bar dataKey="avg" name="Avg Rides" radius={[3, 3, 0, 0]}>
                  {hourlyForecast.map((entry, i) => (
                    <Cell key={i} fill={entry.isPeak ? '#f59e0b' : '#4f8ef7'} fillOpacity={entry.isPeak ? 1 : 0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-3)' }}>
              <span style={{ display: 'inline-block', width: 10, height: 10, background: '#f59e0b', borderRadius: 2, marginRight: 5 }} />
              Orange bars indicate predicted peak demand windows
            </div>
          </div>

          {/* Forecast table */}
          <div className="card">
            <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Forecast Details</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Predicted Rides</th>
                    <th>Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {buildForecast(forecastData?.dailySeries || []).map((d, i) => (
                    <tr key={d.date}>
                      <td>{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</td>
                      <td style={{ fontWeight: '600', color: 'var(--accent)' }}>{d.predicted}</td>
                      <td>
                        <span style={{ fontSize: '12px', color: i < 3 ? 'var(--green)' : i < 5 ? 'var(--orange)' : 'var(--red)' }}>
                          {i < 3 ? '● High' : i < 5 ? '● Medium' : '● Low'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
