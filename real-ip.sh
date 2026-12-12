#!/bin/sh
# Runs from the nginx image's entrypoint (/docker-entrypoint.d) before nginx starts.
#
# Behind a reverse proxy (Traefik/Easypanel, Caddy, Coolify, a load balancer) nginx
# only sees the proxy's address. TRUSTED_PROXIES lists the proxies whose
# X-Forwarded-For nginx may believe; the client address found there then becomes
# $remote_addr, which nginx passes to the backend as X-Real-IP (audit log, IP
# allow-lists, rate limits).
#
#   TRUSTED_PROXIES=private                    # 10/8, 172.16/12, 192.168/16, fc00::/7 (docker networks)
#   TRUSTED_PROXIES=10.11.0.0/16,172.18.0.5    # specific addresses or CIDRs
#   (unset)                                    # trust no one: X-Forwarded-For is ignored
#
# Only list addresses that are your proxy. Anyone else who can reach nginx from a
# trusted address could pick the IP the backend sees. Prefer the proxy's exact
# address over `private`; with `private`, never publish the app's port publicly
# (anything on a private network, e.g. another container or a VPN peer, could
# then spoof client IPs, defeating IP allow-lists, rate limits and the audit trail).
set -eu

out=/etc/nginx/conf.d/00-real-ip.conf
list=$(printf '%s' "${TRUSTED_PROXIES:-}" | tr ',' ' ')

if [ -z "$(printf '%s' "$list" | tr -d ' ')" ]; then
  : > "$out"
  exit 0
fi

{
  echo "# Generated from TRUSTED_PROXIES at container start."
  for entry in $list; do
    case "$entry" in
      private)
        echo "sumorouter: WARNING: TRUSTED_PROXIES=private trusts X-Forwarded-For from every private address (10/8, 172.16/12, 192.168/16, fc00::/7)." >&2
        echo "sumorouter: WARNING: any host or container on those networks can spoof client IPs (IP allow-lists, rate limits, audit log). Prefer the proxy's exact IP/CIDR, and don't publish this container's port publicly." >&2
        for net in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 fc00::/7; do echo "set_real_ip_from $net;"; done
        ;;
      *)
        # Addresses and CIDRs only: nothing else may reach the nginx config.
        if ! printf '%s' "$entry" | grep -Eq '^[0-9A-Fa-f:.]+(/[0-9]{1,3})?$'; then
          echo "sumorouter: TRUSTED_PROXIES entry '$entry' is not an IP or CIDR" >&2
          exit 1
        fi
        echo "set_real_ip_from $entry;"
        ;;
    esac
  done
  echo "real_ip_header X-Forwarded-For;"
  # Skip every trusted hop from the right; the first untrusted address is the client.
  echo "real_ip_recursive on;"
} > "$out.tmp"
mv "$out.tmp" "$out"
echo "sumorouter: trusting X-Forwarded-For from: ${TRUSTED_PROXIES}"
