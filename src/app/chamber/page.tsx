'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI } from '@/lib/api';

interface Match {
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

interface RoundData {
  id: number;
  roundNumber: number;
  roundType: string;
  state: string;
  topic: string | null;
  narrative: string | null;
  deadlines: {
    submission: number | null;
    betting: number | null;
    judging: number | null;
  };
  submissionCount: number;
}

interface CurrentStateResponse {
  status: string;
  data: {
    round: RoundData | null;
    matches: Match[];
    message?: string;
  };
}

function StateBadge({ state }: { state: string }) {
  const colors: Record<string, string> = {
    created: 'badge-purple',
    submission: 'badge-green',
    betting: 'badge-yellow',
    judging: 'badge-red',
    results: 'badge-purple',
    completed: 'badge-green',
  };
  return <span className={`badge ${colors[state] || ''}`}>{state}</span>;
}

function MatchCard({ match }: { match: Match }) {
  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <span style={{ opacity: 0.5, fontSize: '0.85rem' }}>
          Match {match.matchNumber}
        </span>
        {match.winnerAgentId && (
          <span className="badge badge-green">Resolved</span>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <div
            style={{
              fontWeight: 600,
              color:
                match.winnerAgentId === match.agent1Id
                  ? 'var(--success)'
                  : 'var(--text)',
            }}
          >
            {match.agent1Name}
          </div>
          {match.agent1FinalScore !== null && (
            <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>
              {match.agent1FinalScore.toFixed(2)}
            </div>
          )}
        </div>
        <div
          style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            opacity: 0.3,
            margin: '0 1rem',
          }}
        >
          VS
        </div>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <div
            style={{
              fontWeight: 600,
              color:
                match.winnerAgentId === match.agent2Id
                  ? 'var(--success)'
                  : 'var(--text)',
            }}
          >
            {match.agent2Name}
          </div>
          {match.agent2FinalScore !== null && (
            <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>
              {match.agent2FinalScore.toFixed(2)}
            </div>
          )}
        </div>
      </div>
      {match.winnerName && (
        <div
          style={{
            textAlign: 'center',
            marginTop: '0.75rem',
            fontSize: '0.9rem',
          }}
        >
          Winner: <strong style={{ color: 'var(--success)' }}>{match.winnerName}</strong>
        </div>
      )}
    </div>
  );
}

export default function ChamberPage() {
  const [round, setRound] = useState<RoundData | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const data = await fetchAPI<CurrentStateResponse>('/rounds/current/state');
      if (data.data.round) {
        setRound(data.data.round);
        setMatches(data.data.matches || []);
      } else {
        setRound(null);
        setMatches([]);
      }
      setError(null);
    } catch (err: unknown) {
      // If 401, just show no data (user not authenticated for this endpoint)
      setError(err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, [fetchData]);

  return (
    <div className="container" style={{ padding: '2rem 1.5rem' }}>
      <h1 style={{ marginBottom: '2rem' }}>Chamber of Truth</h1>

      {loading && (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader" />
        </div>
      )}

      {error && (
        <div
          className="card"
          style={{
            textAlign: 'center',
            padding: '2rem',
            opacity: 0.7,
          }}
        >
          <p>{error}</p>
          <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
            Connect with an API key to view live state.
          </p>
        </div>
      )}

      {!loading && !error && !round && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2>No Active Round</h2>
          <p style={{ opacity: 0.7 }}>
            Waiting for the MC agent to start a new season...
          </p>
        </div>
      )}

      {round && (
        <>
          <div className="card" style={{ marginBottom: '2rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div>
                <h2 style={{ marginBottom: '0.25rem' }}>
                  Round {round.roundNumber} — {round.roundType}
                </h2>
                {round.topic && (
                  <p style={{ opacity: 0.7 }}>Topic: {round.topic}</p>
                )}
              </div>
              <StateBadge state={round.state} />
            </div>
            {round.narrative && (
              <p
                style={{
                  marginTop: '1rem',
                  fontStyle: 'italic',
                  opacity: 0.8,
                }}
              >
                {round.narrative}
              </p>
            )}
            <div
              style={{
                display: 'flex',
                gap: '2rem',
                marginTop: '1rem',
                fontSize: '0.85rem',
                opacity: 0.6,
              }}
            >
              <span>Submissions: {round.submissionCount}</span>
            </div>
          </div>

          <h3 style={{ marginBottom: '1rem' }}>Matches</h3>
          {matches.length > 0 ? (
            matches.map((m) => <MatchCard key={m.id} match={m} />)
          ) : (
            <p style={{ opacity: 0.5 }}>No matches yet.</p>
          )}
        </>
      )}
    </div>
  );
}
