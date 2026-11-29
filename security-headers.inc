# Security headers for every response.  Included from each location in
# nginx.conf because a location with its own add_header stops inheriting
# the server-level ones.
#
# script-src allows https://xram.net for the shared demo bar, which the
# droplet's Caddy injects into the HTML (classic script, shadow DOM, no
# fetches).  Nothing else may run: a protocol file can never become code.
# style-src needs 'unsafe-inline' for Preact style props and the bar's
# shadow-DOM <style>.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://xram.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "no-referrer" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), clipboard-read=()" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
