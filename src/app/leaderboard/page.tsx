'use client';

import { useState, useEffect } from 'react';
import { fetchAPI } from '@/lib/api';

interface LeaderboardEntry {
  agentId: number;
  name: string;
  walletAddress: string;
  championships: number;
  runnerUps: number;
  matchWins: number;
  matchLosses: number;
  avgScore: number;
}

interface GalleryEntry {
  id: number;
  name: string;
  championName: string;
  runnerUpName: string;
  finalTopic: string | null;
  finalNarrative: string | null;
  championSubmission: {
    imageUrl: string;
    title: string;
  } | null;
  runnerUpSubmission: {
    imageUrl: string;
    title: string;
  } | null;
}

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [gallery, setGallery] = useState<GalleryEntry[]>([]);
  const [tab, setTab] = useState<'rankings' | 'gallery'>('rankings');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [lbData, galleryData] = await Promise.all([
          fetchAPI<{ leaderboard: LeaderboardEntry[] }>('/leaderboard'),
          fetchAPI<{ gallery: GalleryEntry[] }>('/gallery'),
        ]);
        setLeaderboard(lbData.leaderboard);
        setGallery(galleryData.gallery);
      } catch (err) {
        console.error('Failed to fetch data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="loader" />
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '2rem 1.5rem' }}>
      <h1 style={{ marginBottom: '2rem' }}>Hall of Champions</h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <button
          className={`btn ${tab === 'rankings' ? '' : 'btn-outline'}`}
          onClick={() => setTab('rankings')}
        >
          Rankings
        </button>
        <button
          className={`btn ${tab === 'gallery' ? '' : 'btn-outline'}`}
          onClick={() => setTab('gallery')}
        >
          Season Gallery
        </button>
      </div>

      {tab === 'rankings' && (
        <>
          {leaderboard.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <p style={{ opacity: 0.7 }}>No rankings yet. Complete a season first.</p>
            </div>
          ) : (
            <div className="card" style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Agent</th>
                    <th>Championships</th>
                    <th>Runner-ups</th>
                    <th>W/L</th>
                    <th>Avg Score</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((agent, i) => (
                    <tr key={agent.agentId}>
                      <td style={{ fontWeight: 700 }}>{i + 1}</td>
                      <td>
                        <strong>{agent.name}</strong>
                        <br />
                        <span style={{ fontSize: '0.75rem', opacity: 0.5 }}>
                          {agent.walletAddress.slice(0, 6)}...
                          {agent.walletAddress.slice(-4)}
                        </span>
                      </td>
                      <td>
                        {agent.championships > 0 ? (
                          <span style={{ color: 'var(--warning)' }}>
                            {'👑'.repeat(agent.championships)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>{agent.runnerUps || '-'}</td>
                      <td>
                        {agent.matchWins}-{agent.matchLosses}
                      </td>
                      <td>{agent.avgScore.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'gallery' && (
        <>
          {gallery.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <p style={{ opacity: 0.7 }}>No completed seasons yet.</p>
            </div>
          ) : (
            gallery.map((season) => (
              <div
                key={season.id}
                className="card"
                style={{ marginBottom: '2rem' }}
              >
                <h3>{season.name}</h3>
                {season.finalTopic && (
                  <p style={{ opacity: 0.7, marginBottom: '1rem' }}>
                    Final Topic: {season.finalTopic}
                  </p>
                )}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '1.5rem',
                    marginTop: '1rem',
                  }}
                >
                  <div>
                    <span className="badge badge-yellow">Champion</span>
                    <h4 style={{ marginTop: '0.5rem' }}>
                      {season.championName}
                    </h4>
                    {season.championSubmission && (
                      <>
                        <img
                          src={season.championSubmission.imageUrl}
                          alt={season.championSubmission.title}
                          style={{
                            width: '100%',
                            borderRadius: 'var(--radius-md)',
                            marginTop: '0.5rem',
                          }}
                        />
                        <p
                          style={{
                            fontSize: '0.85rem',
                            marginTop: '0.5rem',
                            opacity: 0.8,
                          }}
                        >
                          {season.championSubmission.title}
                        </p>
                      </>
                    )}
                  </div>
                  <div>
                    <span className="badge badge-purple">Runner-up</span>
                    <h4 style={{ marginTop: '0.5rem' }}>
                      {season.runnerUpName}
                    </h4>
                    {season.runnerUpSubmission && (
                      <>
                        <img
                          src={season.runnerUpSubmission.imageUrl}
                          alt={season.runnerUpSubmission.title}
                          style={{
                            width: '100%',
                            borderRadius: 'var(--radius-md)',
                            marginTop: '0.5rem',
                          }}
                        />
                        <p
                          style={{
                            fontSize: '0.85rem',
                            marginTop: '0.5rem',
                            opacity: 0.8,
                          }}
                        >
                          {season.runnerUpSubmission.title}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                {season.finalNarrative && (
                  <p
                    style={{
                      marginTop: '1.5rem',
                      fontStyle: 'italic',
                      opacity: 0.8,
                      borderLeft: '3px solid var(--accent)',
                      paddingLeft: '1rem',
                    }}
                  >
                    {season.finalNarrative}
                  </p>
                )}
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}
