import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Zap, ChevronLeft, Share2, Trash2, Play, Trophy, CalendarDays, Dice1 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useBlitzRealtime } from '@/hooks/useBlitzRealtime';
import { useBlitzIdentity } from '@/hooks/useBlitzIdentity';
import { useBlitzTimer } from '@/hooks/useBlitzTimer';
import {
  startTournament, startTimer, pauseTimer, resetTimer,
  submitScore, placeBet, resetTournament, BlitzPlayer,
} from '@/services/blitzService';
import { generateSchedule } from '@/lib/blitz-schedule';
import BlitzSetup from '@/components/blitz/BlitzSetup';
import BlitzIdentityPicker from '@/components/blitz/BlitzIdentityPicker';
import BlitzMatchTab from '@/components/blitz/BlitzMatchTab';
import BlitzBetsTab from '@/components/blitz/BlitzBetsTab';
import BlitzCalendarTab from '@/components/blitz/BlitzCalendarTab';
import BlitzLeaderboard from '@/components/blitz/BlitzLeaderboard';

export default function BlitzTournament() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { tournament, rounds, bets, loading, refetch } = useBlitzRealtime(id);
  const { playerIndex, isCreator, deviceId, pickPlayer, clearIdentity } = useBlitzIdentity(id, tournament?.created_by ?? null);
  const timerProps = useBlitzTimer(tournament);
  const [activeTab, setActiveTab] = useState('match');
  const [showIdentity, setShowIdentity] = useState(false);

  // ── Handlers ──
  const handleStart = async (config: { totalRounds: number; gamesPerPlayer: number; roundDurationSeconds: number }, names: string[]) => {
    if (!id) return;
    const players: BlitzPlayer[] = names.map(n => ({ name: n.trim(), balance: 0 }));
    const schedule = generateSchedule(names.length, config.totalRounds);
    const { error } = await startTournament(id, config, players, schedule);
    if (error) toast({ title: 'Error starting', description: error, variant: 'destructive' });
    else { toast({ title: 'Tournament started! ⚡' }); refetch(); }
  };

  const handleStartTimer = async () => {
    if (!id || !tournament) return;
    const dur = timerProps.isPaused && tournament.timer_paused_remaining
      ? tournament.timer_paused_remaining : tournament.round_duration_seconds;
    await startTimer(id, dur);
  };

  const handlePauseTimer = async () => { if (id) await pauseTimer(id, Math.ceil(timerProps.secondsLeft)); };
  const handleResetTimer = async () => { if (id && tournament) await resetTimer(id, tournament.round_duration_seconds); };

  const handleSubmitScore = async (scoreA: number, scoreB: number) => {
    if (!id || !tournament) return;
    const round = rounds.find(r => r.round_index === tournament.current_round);
    if (!round) return;
    const { error } = await submitScore(id, round.id, round.round_index, scoreA, scoreB, tournament, bets);
    if (error) toast({ title: 'Error', description: error, variant: 'destructive' });
    else {
      const isLast = tournament.current_round >= tournament.total_rounds;
      toast({ title: isLast ? 'Tournament complete! 🏆' : `Round ${tournament.current_round} done!` });
      refetch();
    }
  };

  const handlePlaceBet = async (bettorIndex: number, prediction: 'A' | 'B', stake: number) => {
    if (!id || !tournament) return;
    const updated = [...tournament.players];
    updated[bettorIndex] = { ...updated[bettorIndex], balance: updated[bettorIndex].balance - stake };
    const { error } = await placeBet(id, tournament.current_round, bettorIndex, prediction, stake, updated);
    if (error) toast({ title: 'Error', description: error, variant: 'destructive' });
    else { toast({ title: `€${stake} bet placed on Team ${prediction}! 🎲` }); refetch(); }
  };

  const handleReset = async () => {
    if (!id || !tournament) return;
    await resetTournament(id, tournament.players.map(p => p.name));
    toast({ title: 'Tournament reset! ⚡' }); refetch();
  };

  // ── Render ──
  if (loading || !tournament) return <div className="min-h-screen bg-background flex items-center justify-center"><div className="text-4xl animate-pulse">⚡</div></div>;

  // Identity picker for non-creator on live tournament
  if (playerIndex === null && tournament.status === 'live' && showIdentity) {
    return <BlitzIdentityPicker players={tournament.players} onPick={(i, n) => { pickPlayer(i, n); setShowIdentity(false); }} onSpectate={() => setShowIdentity(false)} />;
  }

  // Setup
  if (tournament.status === 'setup') {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-lg mx-auto p-4 space-y-6">
          <Button variant="ghost" size="sm" onClick={() => navigate('/blitz')}><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
          {isCreator ? <BlitzSetup tournament={tournament} onStart={handleStart} /> : (
            <div className="text-center space-y-4 py-16"><div className="text-5xl animate-pulse">⚡</div><p className="text-muted-foreground">Waiting for host to start...</p></div>
          )}
        </div>
      </div>
    );
  }

  // Prompt identity if not picked
  if (playerIndex === null && tournament.status === 'live' && !showIdentity) {
    setTimeout(() => setShowIdentity(true), 500);
  }

  const sortedPlayers = tournament.players.map((p, i) => ({ ...p, index: i })).sort((a, b) => b.balance - a.balance);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-lg mx-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/blitz')}><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
          <h1 className="font-bold text-lg flex items-center gap-2"><Zap className="h-5 w-5 text-primary" /> {tournament.name}</h1>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => {
              const url = window.location.href;
              if (navigator.share) navigator.share({ title: tournament.name, url });
              else { navigator.clipboard.writeText(url); toast({ title: 'Link copied! 📋' }); }
            }}><Share2 className="h-4 w-4" /></Button>
            {isCreator && (
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Reset Tournament?</AlertDialogTitle>
                    <AlertDialogDescription>This will permanently wipe all scores, rounds, and bets.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleReset} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Yes, reset</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="match"><Play className="h-3.5 w-3.5 mr-1" /> Match</TabsTrigger>
            <TabsTrigger value="leaderboard"><Trophy className="h-3.5 w-3.5 mr-1" /> Rank</TabsTrigger>
            <TabsTrigger value="calendar"><CalendarDays className="h-3.5 w-3.5 mr-1" /> Calendar</TabsTrigger>
            <TabsTrigger value="bets"><Dice1 className="h-3.5 w-3.5 mr-1" /> Bets</TabsTrigger>
          </TabsList>
          <TabsContent value="match" className="mt-4">
            <BlitzMatchTab tournament={tournament} rounds={rounds} isCreator={isCreator}
              timerProps={timerProps} onStartTimer={handleStartTimer} onPauseTimer={handlePauseTimer}
              onResetTimer={handleResetTimer} onSubmitScore={handleSubmitScore} onBetClick={() => setActiveTab('bets')} />
          </TabsContent>
          <TabsContent value="leaderboard" className="mt-4">
            <BlitzLeaderboard players={sortedPlayers} rounds={rounds} bets={bets} schedule={tournament.schedule} />
          </TabsContent>
          <TabsContent value="calendar" className="mt-4">
            <BlitzCalendarTab tournament={tournament} rounds={rounds} />
          </TabsContent>
          <TabsContent value="bets" className="mt-4">
            <BlitzBetsTab tournament={tournament} bets={bets} playerIndex={playerIndex} onPlaceBet={handlePlaceBet} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
