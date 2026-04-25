import React from 'react';
import Loader from '../src/components/Loader';

// Splash / redirect — actual routing handled by RootGate in _layout.
export default function Index() {
  return <Loader />;
}
