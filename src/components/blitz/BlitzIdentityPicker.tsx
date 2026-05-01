import { BlitzPlayer } from '@/services/blitzService';
import { Button } from '@/components/ui/button';
import { Users } from 'lucide-react';

interface Props {
  players: BlitzPlayer[];
  onPick: (index: number, name: string) => void;
  onSpectate: () => void;
}

export default function BlitzIdentityPicker({ players, onPick, onSpectate }: Props) {
  return (
    <div className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full space-y-6 text-center">
        <div className="space-y-2">
          <Users className="h-10 w-10 mx-auto text-primary" />
          <h2 className="text-2xl font-bold">Who are you?</h2>
          <p className="text-sm text-muted-foreground">Tap your name to join</p>
        </div>
        <div className="grid gap-2">
          {players.map((p, i) => (
            <button
              key={i}
              onClick={() => onPick(i, p.name)}
              className="w-full rounded-lg border-2 border-border hover:border-primary/50 p-4 text-left transition-all hover:bg-primary/5"
            >
              <span className="font-semibold">{p.name}</span>
            </button>
          ))}
        </div>
        <Button variant="ghost" className="w-full text-muted-foreground" onClick={onSpectate}>
          Just watching
        </Button>
      </div>
    </div>
  );
}
