import { useEffect, useState } from "react";
import { readWishes, wishesUrl, type Wishes } from "./matchScore.ts";

export function useWishes(): [Wishes, (wishes: Wishes) => void] {
  const [wishes, setWishes] = useState(() => readWishes(location.search));
  useEffect(() => {
    const restore = () => setWishes(readWishes(location.search));
    addEventListener("popstate", restore);
    return () => removeEventListener("popstate", restore);
  }, []);
  return [wishes, next => {
    // Typing a budget must not fill the browser history.
    history.replaceState(history.state, "", wishesUrl(location.href, next));
    setWishes(next);
  }];
}
