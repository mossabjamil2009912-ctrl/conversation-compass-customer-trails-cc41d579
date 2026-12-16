/** A station link is a bearer credential, not proof of ownership of other stations. */
export function portalLinkValid(
  link: {
    system_id: string;
    customer_phone: string;
    expires_at: string;
    revoked_at: string | null;
  },
  system: { id: string; customer_phone: string; active: boolean },
  now = Date.now(),
) {
  return (
    system.active &&
    link.system_id === system.id &&
    link.customer_phone === system.customer_phone &&
    !link.revoked_at &&
    Date.parse(link.expires_at) > now
  );
}
