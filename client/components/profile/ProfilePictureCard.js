'use client';

import { useRef } from 'react';
import { Check, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useUpdateAvatar } from '@/hooks/useAuthActions';
import { cn } from '@/lib/cn';
import { toastError } from '@/lib/errors';
import { ACCEPTED_TYPES, cropToSquare, ImageError } from './cropImage';
import { PRESET_AVATARS } from './presetAvatars';
import { PresetAvatar, UserAvatar } from './UserAvatar';

// Profile page: upload your own photo, or pick one of the website's avatars, or go back to initials.
// showPreview=false when the page already shows the picture large elsewhere (the Profile page's banner).
export function ProfilePictureCard({ user, showPreview = true, className }) {
  const updateAvatar = useUpdateAvatar();
  const fileInput = useRef(null);
  const selectedPreset = user.avatar?.type === 'preset' ? user.avatar.id : null;
  const busy = updateAvatar.isPending;

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // picking the same file again should still trigger a change
    if (!file) return;
    try {
      const blob = await cropToSquare(file);
      updateAvatar.mutate({ action: 'upload', blob }, { onError: (error) => toastError(error) });
    } catch (error) {
      toast.error(error instanceof ImageError ? error.message : 'That image could not be processed.');
    }
  };

  const choose = (preset) => {
    if (preset === selectedPreset || busy) return;
    updateAvatar.mutate({ action: 'preset', preset }, { onError: (error) => toastError(error) });
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Profile picture</CardTitle>
        <CardDescription>Upload a photo of your own, or pick one of our avatars.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-5">
          {showPreview && <UserAvatar user={user} className={cn('size-20 text-2xl ring-2 ring-border', busy && 'opacity-60')} />}
          <div className="flex flex-wrap gap-2">
            <input ref={fileInput} type="file" accept={ACCEPTED_TYPES.join(',')} className="sr-only" onChange={onFile} aria-label="Choose a photo to upload" tabIndex={-1} />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} loading={busy && updateAvatar.variables?.action === 'upload'} disabled={busy}>
              <Upload /> Upload photo
            </Button>
            {user.avatar && (
              <Button type="button" variant="ghost" onClick={() => updateAvatar.mutate({ action: 'remove' }, { onError: (error) => toastError(error) })} disabled={busy}>
                <Trash2 /> Remove
              </Button>
            )}
          </div>
          <p className="w-full text-xs text-muted-foreground">JPG, PNG or WebP. We crop it to a square from the centre.</p>
        </div>

        <fieldset>
          <legend className="mb-3 text-sm font-medium">Or choose an avatar</legend>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-12 lg:grid-cols-6" role="radiogroup" aria-label="Avatars">
            {PRESET_AVATARS.map((avatar) => {
              const selected = avatar.id === selectedPreset;
              return (
                <button
                  key={avatar.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${avatar.label} avatar`}
                  onClick={() => choose(avatar.id)}
                  disabled={busy}
                  className={cn(
                    'relative aspect-square rounded-full ring-offset-2 ring-offset-card transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait',
                    selected ? 'ring-2 ring-primary' : 'hover:scale-105 hover:ring-2 hover:ring-border',
                  )}
                >
                  <span className="block size-full overflow-hidden rounded-full">
                    <PresetAvatar id={avatar.id} className="size-full" />
                  </span>
                  {selected && (
                    <span className="absolute bottom-0 right-0 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
