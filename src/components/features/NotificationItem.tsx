import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { timeAgo, initials } from "@/lib/utils";
import type { Notification } from "@/types";

interface NotificationItemProps {
  notification: Notification;
  icon: React.ReactNode;
}

function getDisplayName(notification: Notification) {
  return (
    notification.actor?.full_name ||
    notification.actor?.username ||
    notification.actor_full_name ||
    notification.actor_username ||
    "Usuário"
  );
}

function getMessage(notification: Notification) {
  const content = notification.content?.trim() ?? "";
  const displayName = getDisplayName(notification);
  const username = notification.actor?.username || notification.actor_username;

  if (displayName && content.startsWith(`${displayName} `)) {
    return content.slice(displayName.length + 1).trim();
  }

  if (username && content.startsWith(`${username} `)) {
    return content.slice(username.length + 1).trim();
  }

  return content;
}

export function NotificationItem({ notification, icon }: NotificationItemProps) {
  const displayName = getDisplayName(notification);
  const message = getMessage(notification);

  return (
    <Card
      className={
        "flex-row items-center gap-3 p-3" +
        (!notification.read ? " border-primary/40 bg-primary/5" : "")
      }
    >
      <div className="bg-muted flex size-9 items-center justify-center rounded-full">
        {icon}
      </div>
      {notification.actor ? (
        <Avatar className="size-9">
          <AvatarImage src={notification.actor.avatar_url ?? undefined} />
          <AvatarFallback>{initials(displayName)}</AvatarFallback>
        </Avatar>
      ) : (
        <div className="bg-muted flex size-9 items-center justify-center rounded-full text-xs font-semibold">
          TH
        </div>
      )}
      <div className="flex-1">
        <p className="text-sm">
          <span className="font-semibold">{displayName}</span>
          <span className="ml-1">{message}</span>
        </p>
        <p className="text-muted-foreground text-xs">{timeAgo(notification.created_at)}</p>
      </div>
      {!notification.read && <span className="bg-primary size-2 rounded-full" />}
    </Card>
  );
}
