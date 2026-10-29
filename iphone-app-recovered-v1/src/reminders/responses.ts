import * as Notifications from 'expo-notifications';

// Register before React mounts so notification launches are captured on iOS.
const pending: Notifications.NotificationResponse[] = [];
let consume: ((response: Notifications.NotificationResponse) => void) | undefined;
const seen = new Set<string>();

function receive(response: Notifications.NotificationResponse): void {
  if (response.notification.request.content.data?.feature !== 'creative-reminder') return;
  const id = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
  if (seen.has(id)) return;
  seen.add(id);
  if (consume) consume(response); else pending.push(response);
}

Notifications.addNotificationResponseReceivedListener(receive);

export async function listenForReminderActions(handler: (response: Notifications.NotificationResponse) => void): Promise<() => void> {
  consume = handler;
  const last = await Notifications.getLastNotificationResponseAsync();
  if (last) receive(last);
  for (const response of pending.splice(0)) handler(response);
  await Notifications.clearLastNotificationResponseAsync();
  return () => { if (consume === handler) consume = undefined; };
}
