import { useNavigate } from 'react-router-dom';
import { Button, Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <Screen>
      <ScreenHeader title="Hier stopt geen tram" />
      <Notice title="Dit adres bestaat niet" action={<Button onClick={() => navigate('/')}>Naar vandaag</Button>} />
    </Screen>
  );
}
