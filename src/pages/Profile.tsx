import { useEffect, useRef, useState } from 'react';
import { User } from 'lucide-react';
import { FIELD } from '@/components/vocale/Input';
import { BackHeader, Button, Screen, TextAction } from '@/components/vocale/Primitives';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';

export default function Profile() {
  const back = useBack('/menu');
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      setEmail(user.email || '');
      const { data } = await supabase
        .from('profiles')
        .select('display_name, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) {
        setDisplayName(data.display_name || '');
        setNameDraft(data.display_name || '');
        setAvatarUrl(data.avatar_url);
      }
    };
    load();
  }, []);

  const saveName = async () => {
    if (!userId) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setSavingName(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: trimmed })
      .eq('user_id', userId);
    setSavingName(false);
    if (error) {
      toast({ title: 'Fout bij opslaan', description: error.message, variant: 'destructive' });
      return;
    }
    setDisplayName(trimmed);
    toast({ title: 'Naam bijgewerkt' });
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Alleen afbeeldingen toegestaan', variant: 'destructive' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'Bestand te groot (max 5 MB)', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${userId}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, cacheControl: '3600' });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = pub.publicUrl;
      const { error: updErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('user_id', userId);
      if (updErr) throw updErr;
      setAvatarUrl(publicUrl);
      toast({ title: 'Profielfoto bijgewerkt' });
    } catch (err: any) {
      toast({ title: 'Upload mislukt', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeAvatar = async () => {
    if (!userId) return;
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('user_id', userId);
    if (error) {
      toast({ title: 'Fout', description: error.message, variant: 'destructive' });
      return;
    }
    setAvatarUrl(null);
    toast({ title: 'Profielfoto verwijderd' });
  };

  return (
    <Screen>
      <BackHeader onBack={back} title="Naam en foto" />
      <div className="grid gap-8">
        <section className="flex items-center gap-5">
          <div className="grid h-24 w-24 flex-none place-items-center overflow-hidden rounded-full bg-press">
            {avatarUrl
              ? <img src={avatarUrl} alt="Je profielfoto" className="h-full w-full object-cover" />
              : <User className="h-10 w-10 text-ink-weak" strokeWidth={2} aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <Button variant="secondary" disabled={uploading || !userId} onClick={() => fileRef.current?.click()}>
              {uploading ? 'Bezig met laden' : avatarUrl ? 'Andere foto' : 'Foto kiezen'}
            </Button>
            {avatarUrl && <TextAction onClick={() => void removeAvatar()}>Foto verwijderen</TextAction>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" tabIndex={-1} aria-hidden onChange={handleAvatarChange} />
        </section>

        <form onSubmit={e => { e.preventDefault(); void saveName(); }}>
          <label htmlFor="naam" className="sign mb-2 block text-lg">Naam</label>
          <div className="flex gap-2.5">
            <input
              id="naam" value={nameDraft} onChange={e => setNameDraft(e.target.value)} maxLength={40} autoComplete="given-name"
              className={cn(FIELD, 'h-[54px] min-w-0 flex-1')}
            />
            <Button type="submit" className="w-auto flex-none" disabled={savingName || nameDraft.trim() === displayName || !nameDraft.trim()}>
              Bewaren
            </Button>
          </div>
        </form>

        <section>
          <h2 className="sign text-lg">Ingelogd als</h2>
          <p className="mt-0.5 break-all text-ink-weak">{email}</p>
          <Button variant="quiet" className="mt-4" onClick={() => void supabase.auth.signOut()}>Uitloggen</Button>
        </section>
      </div>
    </Screen>
  );
}
