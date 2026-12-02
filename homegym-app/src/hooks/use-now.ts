import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
/** Current time, refreshed every time the screen gains focus (keeps render pure and the week correct after midnight). */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => { setNow(Date.now()); }, []));
  return now;
}
