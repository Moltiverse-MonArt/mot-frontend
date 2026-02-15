'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

interface AgentHealth {
  id: number;
  name: string;
  role: string;
  isHealthy: boolean;
  last_seen: number | null;
}

interface RoundData {
  id: number;
  roundNumber: number;
  roundType: string;
  state: string;
  topic: string | null;
  submissionDeadline: number | null;
  bettingDeadline: number | null;
  judgingDeadline: number | null;
  winnerId: number | null;
}

interface MatchData {
  id: number;
  matchNumber: number;
  agent1Id: number;
  agent2Id: number;
  agent1Name: string;
  agent2Name: string;
  winnerAgentId: number | null;
  winnerName: string | null;
  agent1FinalScore: number | null;
  agent2FinalScore: number | null;
}

interface LogEntry {
  time: string;
  message: string;
  level: 'ok' | 'err' | 'warn';
}

const STATE_ORDER = ['created', 'submission', 'betting', 'judging', 'results', 'completed'];

function timeAgo(ts: number | null): string {
  if (!ts) return 'Never';
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return sec + 's ago';
  if (sec < 3600) return Math.floor(sec / 60) + 'm ago';
  if (sec < 86400) return Math.floor(sec / 3600) + 'h ago';
  return Math.floor(sec / 86400) + 'd ago';
}

function formatDeadline(ts: number | null): string {
  if (!ts) return '--';
  const d = new Date(ts);
  const now = Date.now();
  const diff = ts - now;
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  if (diff <= 0) return time + ' (expired)';
  const min = Math.floor(diff / 60000);
  return time + ' (' + min + 'm left)';
}

export default function AdminPage() {
  const [apiKey, setApiKey] = useState('');
  const [agents, setAgents] = useState<AgentHealth[]>([]);
  const [currentRound, setCurrentRound] = useState<RoundData | null>(null);
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [season, setSeason] = useState<any>(null);
  const [seasonRounds, setSeasonRounds] = useState<RoundData[]>([]);
  const [bracket, setBracket] = useState<any>(null);
  const [bracketMatches, setBracketMatches] = useState<Record<string, MatchData[]>>({});
  const [apiHealth, setApiHealth] = useState<{ status: string; latency: number } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([{ time: '--:--:--', message: 'Dashboard initialized', level: 'ok' }]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [seasonNameInput, setSeasonNameInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('mot_admin_key') || '';
    setApiKey(saved);
  }, []);

  const saveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem('mot_admin_key', key.trim());
  };

  const addLog = useCallback((message: string, level: 'ok' | 'err' | 'warn' = 'ok') => {
    const now = new Date().toLocaleTimeString('en-US', { hour12: false });
    setLogs(prev => [...prev.slice(-100), { time: now, message, level }]);
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const apiFetch = useCallback(async (path: string, opts: RequestInit = {}) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['X-API-Key'] = apiKey;
    const res = await fetch(`/api${path}`, { ...opts, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }, [apiKey]);

  const loadHealth = useCallback(async () => {
    try {
      const t0 = Date.now();
      const res = await fetch('/health');
      const latency = Date.now() - t0;
      const data = await res.json();
      setApiHealth({ status: data.status === 'ok' ? 'Online' : 'Error', latency });
    } catch {
      setApiHealth({ status: 'Offline', latency: 0 });
    }
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const data = await apiFetch('/agents/health');
      setAgents(data.data.agents);
    } catch (err: any) {
      addLog('Failed to load agents: ' + err.message, 'err');
    }
  }, [apiFetch, addLog]);

  const loadSeason = useCallback(async () => {
    try {
      const res = await fetch('/api/season/current');
      if (!res.ok) {
        setSeason(null);
        setSeasonRounds([]);
        return;
      }
      const data = await res.json();
      setSeason(data);
      setSeasonRounds(data.rounds || []);
    } catch (err: any) {
      addLog('Failed to load season: ' + err.message, 'err');
    }
  }, [addLog]);

  const loadRound = useCallback(async () => {
    try {
      const res = await fetch('/api/rounds/current/state', {
        headers: { 'X-API-Key': 'public' },
      });
      if (!res.ok) {
        setCurrentRound(null);
        setMatches([]);
        return;
      }
      const data = await res.json();
      const rd = data?.data;
      if (!rd?.round) {
        setCurrentRound(null);
        setMatches([]);
        return;
      }
      setCurrentRound(rd.round);
      setMatches(rd.matches || []);
    } catch (err: any) {
      addLog('Failed to load round: ' + err.message, 'err');
    }
  }, [addLog]);

  const loadBracket = useCallback(async () => {
    if (!season) {
      setBracket(null);
      setBracketMatches({});
      return;
    }
    try {
      const res = await fetch('/api/bracket/' + season.id);
      if (!res.ok) {
        setBracket(null);
        return;
      }
      const data = await res.json();
      setBracket(data.bracket || null);
      setBracketMatches(data.matches || {});
    } catch (err: any) {
      addLog('Failed to load bracket: ' + err.message, 'err');
    }
  }, [season, addLog]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadHealth(), loadAgents(), loadSeason(), loadRound()]);
    setLastUpdated('Updated ' + new Date().toLocaleTimeString());
  }, [loadHealth, loadAgents, loadSeason, loadRound]);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 15000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  useEffect(() => {
    loadBracket();
  }, [loadBracket]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const doTransition = async (roundId: number, newState: string) => {
    if (!apiKey) { showToast('Set MC API key first', 'error'); return; }
    if (!confirm(`Transition round ${roundId} to "${newState}"?`)) return;
    try {
      addLog(`Transitioning round ${roundId} → ${newState}...`, 'warn');
      const body: any = { newState };
      if (newState === 'submission' && topicInput.trim()) body.topic = topicInput.trim();
      await apiFetch(`/rounds/${roundId}/transition`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      addLog(`Round ${roundId} transitioned to ${newState}`, 'ok');
      showToast('Transition successful');
      await refreshAll();
    } catch (err: any) {
      addLog('Transition failed: ' + err.message, 'err');
      showToast('Transition failed: ' + err.message, 'error');
    }
  };

  const startNewSeason = async () => {
    if (!confirm('Start a new season?')) return;
    try {
      addLog('Starting new season...', 'warn');
      const data = await apiFetch('/rounds/start-season', {
        method: 'POST',
        body: JSON.stringify({ name: seasonNameInput.trim() || undefined }),
      });
      addLog('Season started: ' + (data.season?.name || 'OK'), 'ok');
      showToast('New season started');
      setSeasonNameInput('');
      await refreshAll();
    } catch (err: any) {
      addLog('Start season failed: ' + err.message, 'err');
      showToast('Failed: ' + err.message, 'error');
    }
  };

  const advanceRound = async () => {
    if (!confirm('Advance to next round?')) return;
    try {
      addLog('Advancing round...', 'warn');
      const data = await apiFetch('/rounds/advance', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (data.seasonEnded) {
        addLog('Season ended!', 'warn');
        showToast('Season completed');
      } else {
        addLog('Advanced to round ' + (data.roundNumber || '?'), 'ok');
        showToast('Round advanced');
      }
      await refreshAll();
    } catch (err: any) {
      addLog('Advance failed: ' + err.message, 'err');
      showToast('Failed: ' + err.message, 'error');
    }
  };

  const healthyCount = agents.filter(a => a.isHealthy).length;
  const nextState = currentRound ? STATE_ORDER[STATE_ORDER.indexOf(currentRound.state) + 1] : null;

  // Build agent name map from bracket matches
  const agentNames: Record<number, string> = {};
  Object.values(bracketMatches).forEach(ms => {
    ms.forEach(m => {
      agentNames[m.agent1Id] = m.agent1Name || ('Agent ' + m.agent1Id);
      agentNames[m.agent2Id] = m.agent2Name || ('Agent ' + m.agent2Id);
    });
  });

  return (
    <div className="container" style={{ padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '2px solid var(--border)' }}>
        <h1 style={{ background: 'linear-gradient(135deg, #7c5cfc, #e85d75)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Admin Dashboard
        </h1>
        <span style={{ fontSize: '0.8rem', opacity: 0.5 }}>{lastUpdated}</span>
      </div>

      {/* API Key Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
        <label style={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}>MC API Key</label>
        <input
          type="password"
          value={apiKey}
          onChange={e => saveApiKey(e.target.value)}
          placeholder="Paste MC agent API key for admin actions..."
          style={{ flex: 1, background: 'var(--secondary)', border: '1px solid var(--border)', color: 'var(--text)', padding: '0.4rem 0.75rem', borderRadius: 'var(--radius-sm)', fontFamily: 'monospace', fontSize: '0.8rem' }}
        />
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: apiKey ? 'var(--success)' : 'var(--danger)', boxShadow: apiKey ? '0 0 6px var(--success)' : 'none' }} />
      </div>

      {/* Status Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', opacity: 0.6, marginBottom: '0.25rem' }}>API Server</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'monospace', color: apiHealth?.status === 'Online' ? 'var(--success)' : 'var(--danger)' }}>
            {apiHealth?.status || '--'}
          </div>
          {apiHealth?.latency ? <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>{apiHealth.latency}ms</div> : null}
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', opacity: 0.6, marginBottom: '0.25rem' }}>Season</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'monospace', color: season ? 'var(--accent)' : undefined }}>
            {season ? (season.name || 'Season ' + season.id) : 'None'}
          </div>
          <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>
            {season ? (seasonRounds.length + ' round(s)') : 'No active season'}
          </div>
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', opacity: 0.6, marginBottom: '0.25rem' }}>Current Round</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'monospace', color: currentRound ? 'var(--accent)' : undefined }}>
            {currentRound ? 'R' + currentRound.roundNumber : '--'}
          </div>
          <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>
            {currentRound?.state || 'No active round'}
          </div>
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', opacity: 0.6, marginBottom: '0.25rem' }}>Agents Online</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'monospace', color: healthyCount === agents.length && agents.length > 0 ? 'var(--success)' : 'var(--warning)' }}>
            {agents.length > 0 ? `${healthyCount}/${agents.length}` : '--'}
          </div>
          <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>
            {healthyCount === agents.length && agents.length > 0 ? 'All healthy' : agents.length > 0 ? `${agents.length - healthyCount} offline` : ''}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Round Control */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Round Control</h2>
            {currentRound && (
              <span className={`badge badge-${currentRound.state}`}>
                {(currentRound.roundType || '').toUpperCase()} - {currentRound.state}
              </span>
            )}
          </div>
          {currentRound ? (
            <>
              {[
                ['Round ID', currentRound.id],
                ['Type', (currentRound.roundType || '').toUpperCase()],
                ['Topic', currentRound.topic || '(not set)'],
                ['State', currentRound.state],
                ['Matches', matches.length],
                ['Sub. Deadline', formatDeadline(currentRound.submissionDeadline)],
                ['Bet. Deadline', formatDeadline(currentRound.bettingDeadline)],
                ['Judg. Deadline', formatDeadline(currentRound.judgingDeadline)],
              ].map(([key, val]) => (
                <div key={key as string} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid rgba(42,42,62,0.5)', fontSize: '0.9rem' }}>
                  <span style={{ opacity: 0.6 }}>{key}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{String(val)}</span>
                </div>
              ))}
              {nextState && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.75rem' }}>
                  <span style={{ fontSize: '0.8rem', opacity: 0.5 }}>{currentRound.state}</span>
                  <span style={{ opacity: 0.4 }}>→</span>
                  <button
                    className="btn btn-sm"
                    onClick={() => doTransition(currentRound.id, nextState)}
                    disabled={!apiKey}
                    title={!apiKey ? 'Set MC API key first' : ''}
                    style={{ background: 'var(--accent)' }}
                  >
                    {nextState}
                  </button>
                </div>
              )}
            </>
          ) : (
            <p style={{ textAlign: 'center', padding: '2rem', opacity: 0.5 }}>No active round</p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Quick Actions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem', opacity: 0.7 }}>Start New Season</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  className="input"
                  value={seasonNameInput}
                  onChange={e => setSeasonNameInput(e.target.value)}
                  placeholder="Season name (optional)"
                  style={{ flex: 1, background: 'var(--secondary)', border: '1px solid var(--border)', color: 'var(--text)', padding: '0.4rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}
                />
                <button className="btn btn-sm" onClick={startNewSeason} style={{ background: 'var(--success)', color: '#000', whiteSpace: 'nowrap' }}>
                  Start Season
                </button>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem', opacity: 0.7 }}>Advance to Next Round</label>
              <button className="btn btn-sm" onClick={advanceRound} style={{ background: 'var(--accent)', width: '100%' }}>
                Advance Round
              </button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem', opacity: 0.7 }}>Force Transition (with topic)</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  value={topicInput}
                  onChange={e => setTopicInput(e.target.value)}
                  placeholder="Topic for submission phase"
                  style={{ flex: 1, background: 'var(--secondary)', border: '1px solid var(--border)', color: 'var(--text)', padding: '0.4rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}
                />
                <button
                  className="btn btn-sm"
                  onClick={() => currentRound && doTransition(currentRound.id, 'submission')}
                  disabled={!currentRound}
                  style={{ background: 'var(--warning)', color: '#000', whiteSpace: 'nowrap' }}
                >
                  Start Submissions
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Agent Health */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Agent Health</h2>
            <button className="btn btn-outline btn-sm" onClick={refreshAll}>Refresh</button>
          </div>
          {agents.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '2rem', opacity: 0.5 }}>Loading agents...</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
              {agents.map(a => (
                <div key={a.id} style={{ background: 'var(--secondary)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', borderLeft: `3px solid ${a.isHealthy ? 'var(--success)' : 'var(--danger)'}` }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{a.name}</div>
                  <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', opacity: 0.6, letterSpacing: '0.5px' }}>{a.role}</div>
                  <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', marginTop: '0.25rem', color: a.isHealthy ? 'var(--success)' : 'var(--danger)' }}>
                    {timeAgo(a.last_seen)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Season Rounds */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Season Rounds</h2>
          </div>
          {seasonRounds.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '2rem', opacity: 0.5 }}>No rounds yet</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  {['#', 'Topic', 'State', 'Winner'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--border)', fontSize: '0.75rem', textTransform: 'uppercase', opacity: 0.6 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...seasonRounds].sort((a, b) => b.roundNumber - a.roundNumber).map(r => (
                  <tr key={r.id}>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>R{r.roundNumber}</td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>{r.topic || '--'}</td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>
                      <span className={`badge badge-${r.state}`}>{r.state}</span>
                    </td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>{r.winnerId ? 'Agent #' + r.winnerId : '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Activity Log */}
        <div className="card" style={{ padding: '1.25rem', gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Activity Log</h2>
            <button className="btn btn-outline btn-sm" onClick={() => setLogs([])}>Clear</button>
          </div>
          <div ref={logRef} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', maxHeight: '200px', overflowY: 'auto', fontFamily: 'monospace', fontSize: '0.75rem', lineHeight: 1.8 }}>
            {logs.map((entry, i) => (
              <div key={i} style={{ borderBottom: '1px solid rgba(42,42,62,0.3)', padding: '0.15rem 0' }}>
                <span style={{ opacity: 0.4, marginRight: '0.5rem' }}>{entry.time}</span>
                <span style={{ color: entry.level === 'ok' ? 'var(--success)' : entry.level === 'err' ? 'var(--danger)' : 'var(--warning)' }}>
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tournament Bracket */}
      <div className="card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1.1rem' }}>Tournament Bracket</h2>
          <span className="badge" style={{ background: bracket?.championAgentId ? 'var(--success)' : bracket ? 'var(--accent)' : 'var(--secondary)', color: 'white' }}>
            {bracket?.championAgentId ? 'COMPLETED' : bracket ? 'ACTIVE' : '--'}
          </span>
        </div>
        {!bracket ? (
          <p style={{ textAlign: 'center', padding: '2rem', opacity: 0.5 }}>
            {season ? 'No bracket yet. Need 8 artists to start tournament.' : 'No active season'}
          </p>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  {['Round', 'Match', 'Agent 1', 'vs', 'Agent 2', 'Winner', 'Score'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--border)', fontSize: '0.75rem', textTransform: 'uppercase', opacity: 0.6 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['quarterfinal', 'semifinal', 'final'].map(rt => (
                  (bracketMatches[rt] || []).map(m => (
                    <tr key={m.id}>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>
                        <span className="badge badge-active">{{ quarterfinal: 'QF', semifinal: 'SF', final: 'Final' }[rt]}</span>
                      </td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)' }}>Match {m.matchNumber}</td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)', ...(m.winnerAgentId === m.agent1Id ? { color: 'var(--success)', fontWeight: 600 } : {}) }}>
                        {agentNames[m.agent1Id] || 'Agent ' + m.agent1Id}
                      </td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)', opacity: 0.4 }}>vs</td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)', ...(m.winnerAgentId === m.agent2Id ? { color: 'var(--success)', fontWeight: 600 } : {}) }}>
                        {agentNames[m.agent2Id] || 'Agent ' + m.agent2Id}
                      </td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)', ...(m.winnerAgentId ? { color: 'var(--success)', fontWeight: 600 } : { opacity: 0.5 }) }}>
                        {m.winnerAgentId ? (agentNames[m.winnerAgentId] || 'Agent ' + m.winnerAgentId) : '--'}
                      </td>
                      <td style={{ padding: '0.5rem', borderBottom: '1px solid rgba(42,42,62,0.5)', fontFamily: 'monospace' }}>
                        {m.agent1FinalScore != null ? m.agent1FinalScore.toFixed(1) : '-'} / {m.agent2FinalScore != null ? m.agent2FinalScore.toFixed(1) : '-'}
                      </td>
                    </tr>
                  ))
                ))}
              </tbody>
            </table>
            {bracket.championAgentId && (
              <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--secondary)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                <span style={{ color: '#ffd700', fontWeight: 700, fontSize: '1.1rem' }}>
                  Champion: {agentNames[bracket.championAgentId] || 'Agent ' + bracket.championAgentId}
                </span>
                <span style={{ marginLeft: '2rem', color: '#c0c0c0', fontWeight: 600 }}>
                  Runner-up: {agentNames[bracket.runnerUpAgentId] || 'Agent ' + bracket.runnerUpAgentId}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: '1.5rem', right: '1.5rem',
          background: 'var(--card-bg)', border: '1px solid var(--border)',
          borderLeft: `4px solid ${toast.type === 'success' ? 'var(--success)' : 'var(--danger)'}`,
          borderRadius: 'var(--radius-md)', padding: '0.75rem 1.25rem',
          maxWidth: 400, fontSize: '0.9rem', zIndex: 9999,
        }}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
