import { router } from 'expo-router';

/** Go to the previous page, or to `fallback` when the app was opened straight onto this one. */
export function goBack(fallback: string) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as any);
}

let resetting: string | null = null;

/** Close anything open on top (share cards, plans) and leave this page with nothing behind it. */
export function resetTo(href: string) {
  // Signing out reaches here twice (the action itself and the layout's guard): once is enough
  if (resetting === href) return;
  resetting = href;
  setTimeout(() => {
    resetting = null;
  }, 0);
  if (router.canDismiss()) router.dismissAll();
  router.replace(href as any);
}
