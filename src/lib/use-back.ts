import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/** Terug naar waar je vandaan kwam, of naar een vaste plek als je hier rechtstreeks binnenkwam. */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate();
  return useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, fallback]);
}
