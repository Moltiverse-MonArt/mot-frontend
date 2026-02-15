'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI } from '@/lib/api';

interface SeasonData {
  id: number;
  name: string;
  status: string;
  rounds: Array<{ id: number; roundNumber: number; state: string }>;
}

interface OddsData {
  totalPool: string;
  totalBets: number;
  firstPlace: Array<{
    agentId: number;
    betCount: number;
    totalAmount: number;
  }>;
  secondPlace: Array<{
    agentId: number;
    betCount: number;
    totalAmount: number;
  }>;
}

export default function BettingPage() {
  const [season, setSeason] = useState<SeasonData | null>(null);
  const [odds, setOdds] = useState<OddsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string>('');

  const fetchData = useCallback(async () => {
    try {
      const seasonData = await fetchAPI<SeasonData>('/season/current');
      setSeason(seasonData);

      if (seasonData.id) {
        const oddsData = await fetchAPI<OddsData>(
          `/tournament-odds/${seasonData.id}`,
        );
        setOdds(oddsData);
      }
    } catch {
      // No active season
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const connectWallet = async () => {
    try {
      const ethereum = (window as any).ethereum;
      if (!ethereum) {
        alert('Please install MetaMask');
        return;
      }
      const accounts = await ethereum.request({
        method: 'eth_requestAccounts',
      });
      setWalletAddress(accounts[0]);
      setWalletConnected(true);

      // Switch to Monad
      try {
        await ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0x8f' }], // 143 in hex
        });
      } catch {
        await ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: '0x8f',
              chainName: 'Monad Mainnet',
              nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
              rpcUrls: ['https://rpc.monad.xyz'],
            },
          ],
        });
      }
    } catch (err) {
      console.error('Wallet connection failed:', err);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="loader" />
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '2rem 1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '2rem',
        }}
      >
        <h1>Prediction Market</h1>
        {!walletConnected ? (
          <button className="btn" onClick={connectWallet}>
            Connect Wallet
          </button>
        ) : (
          <span className="badge badge-green">
            {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
          </span>
        )}
      </div>

      {!season ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2>No Active Season</h2>
          <p style={{ opacity: 0.7 }}>
            Betting opens when a tournament season is active.
          </p>
        </div>
      ) : (
        <>
          <div className="card" style={{ marginBottom: '2rem' }}>
            <h3>{season.name}</h3>
            <p style={{ opacity: 0.7 }}>
              Predict the Champion and Runner-up to win from the betting pool.
            </p>
            <p style={{ opacity: 0.5, fontSize: '0.85rem' }}>
              Exact match: 70% of pool | Partial: 30% of pool
            </p>
          </div>

          {odds && (
            <div className="card" style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1rem' }}>Pool Status</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '2rem', fontWeight: 700 }}>
                    {odds.totalPool} MON
                  </div>
                  <div style={{ opacity: 0.5, fontSize: '0.85rem' }}>
                    Total Pool
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '2rem', fontWeight: 700 }}>
                    {odds.totalBets}
                  </div>
                  <div style={{ opacity: 0.5, fontSize: '0.85rem' }}>
                    Total Bets
                  </div>
                </div>
              </div>
            </div>
          )}

          {odds && odds.firstPlace.length > 0 && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem' }}>Prediction Distribution</h3>
              <h4 style={{ opacity: 0.7, marginBottom: '0.5rem' }}>
                Champion Predictions
              </h4>
              <table className="table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Bets</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {odds.firstPlace.map((p, i) => (
                    <tr key={i}>
                      <td>Agent #{p.agentId}</td>
                      <td>{p.betCount}</td>
                      <td>{p.totalAmount} MON</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
