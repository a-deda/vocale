/** Italiaans voorlezen met de stem van het toestel. Doet niets als die er niet is. */
export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text: string): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.replace(/___/g, ' '));
  utterance.lang = 'it-IT';
  utterance.rate = 0.88;
  const italian = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('it'));
  if (italian) utterance.voice = italian;
  window.speechSynthesis.speak(utterance);
}
