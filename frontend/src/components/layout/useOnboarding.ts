import { useState } from 'react';

const ONBOARDING_KEY = 'agromanager_onboarding_done';

export function useOnboarding() {
  const [show, setShow] = useState(() => !localStorage.getItem(ONBOARDING_KEY));
  const dismiss = () => {
    localStorage.setItem(ONBOARDING_KEY, '1');
    setShow(false);
  };
  return { show, dismiss };
}
