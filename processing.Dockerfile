# Bun binary for the stages below
# The Bun tag must match `.bun-version`; `.github/scripts/verify-bun-version.ts` checks it in CI.
FROM oven/bun:1.5.0-debian AS bun

# osm2pgsql built with LuaJIT instead of Lua 5.3: the topic Lua (most of the nightly run) is about
# twice as fast. Debian only ships a Lua 5.3 build. Bump the tag together with the backports
# package below. Benchmark and data check: processing/profiling/README.md
FROM debian:trixie AS osm2pgsql_luajit
ARG OSM2PGSQL_VERSION=2.3.1
RUN apt update && apt install -y --no-install-recommends ca-certificates git cmake make g++ libboost-dev \
  libexpat1-dev zlib1g-dev libbz2-dev libpq-dev libproj-dev libluajit-5.1-dev nlohmann-json3-dev \
  libosmium2-dev libprotozero-dev libfmt-dev
RUN git clone --depth 1 --branch ${OSM2PGSQL_VERSION} https://github.com/osm2pgsql-dev/osm2pgsql.git /src && \
  cmake -S /src -B /build -DWITH_LUAJIT=ON -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTS=OFF && \
  cmake --build /build -j"$(nproc)" --target osm2pgsql

FROM debian:trixie AS testing
WORKDIR /processing

# Install Lua and "luarocks" (Lua package manager) – https://luarocks.org/
# curl: LuaLS download in typecheck-lua-in-container.ts.
RUN apt update && apt install -y lua5.3 liblua5.3-dev luarocks curl

# `busted` is our testing framework https://lunarmodules.github.io/busted/
# `inspect` is to print / inspect tables https://github.com/kikito/inspect.lua
# `penlight` is to add python like helpers to lua https://lunarmodules.github.io/Penlight/, https://github.com/lunarmodules/Penlight, https://luarocks.org/modules/tieske/penlight
# `ftcsv` is to read CSV files https://github.com/FourierTransformer/ftcsv, https://luarocks.org/modules/fouriertransformer/ftcsv
#
# REMINDER: `docker compose build processing` is required to install new packages
RUN luarocks install busted && \
    luarocks install inspect && \
    luarocks install penlight && \
    luarocks install ftcsv

# bun: Lua typecheck runner (`typecheck-lua-in-container.ts`); inherited by `processing`.
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/bunx

ENTRYPOINT [ "busted" ]
CMD ["--pattern=%.test%.lua$", "/processing/topics/"]
# Testing: Hacky way to only run a specific file
# CMD ["--pattern=%BikelaneTodos.test%.lua$", "/processing/topics/"]

FROM testing AS processing

# reset the entrypoint
ENTRYPOINT []

ARG DEBIAN_FRONTEND=noninteractive
ENV TZ=Europe/Berlin
LABEL maintainer="FixMyCity - https://fixmycity.de"

# osm2pgsql >= 2.3.0 from trixie-backports (accepted 2026-06-17, 2.3.0+ds-2~bpo13+1).
# Needed for :as_point(n) and n_points() in flex Lua (downstream error-table work).
# curl is pinned to backports alongside osm2pgsql to avoid libcurl4 version collision.
RUN echo "deb http://deb.debian.org/debian trixie-backports main" > /etc/apt/sources.list.d/backports.list
# The LuaJIT osm2pgsql in /usr/local/bin comes before the Debian one in PATH. `lua-filesystem` is the
# LuaJIT build of LuaFileSystem (penlight); the pure-Lua rocks above are found through LUA_PATH.
RUN apt update && \
  apt install -y -t trixie-backports osm2pgsql osmium-tool curl && \
  apt install -y wget python3 python3-requests python3-pyosmium && \
  apt install -y --no-install-recommends libluajit-5.1-2 lua-filesystem && \
  ln -s /usr/lib/python3-pyosmium/pyosmium-up-to-date /usr/local/bin/ && \
  apt upgrade -y
COPY --from=osm2pgsql_luajit /build/osm2pgsql /usr/local/bin/osm2pgsql
ENV LUA_PATH="./?.lua;/usr/local/share/lua/5.3/?.lua;/usr/local/share/lua/5.3/?/init.lua;/usr/share/lua/5.3/?.lua;/usr/share/lua/5.3/?/init.lua;;"

# 'data' folder is root
RUN mkdir /data

# copy the source code
COPY processing /processing/

# `bun fmt` config for dev `generateTypes`. Not in `/processing`, which is a bind mount in dev.
COPY bunfig.toml /bunfig.toml

# Download and setup Geofabrik OAuth client to /usr/local/bin (outside the mounted volume).
# Pinned to the last commit where the script is a single file; later ones import a package of that repo.
# `--help` runs all imports, so a broken script fails the build and not the nightly login.
# Note: This is where (the only place) `python3-requests` is used.
ARG GEOFABRIK_OAUTH_CLIENT_COMMIT=7936bbcca2f3875f6c51d697c0bcd47208d8bac1
RUN curl --fail --silent --show-error --location --retry 3 -o /usr/local/bin/oauth_cookie_client.py \
      https://raw.githubusercontent.com/geofabrik/sendfile_osm_oauth_protector/${GEOFABRIK_OAUTH_CLIENT_COMMIT}/oauth_cookie_client.py && \
    chmod +x /usr/local/bin/oauth_cookie_client.py && \
    python3 /usr/local/bin/oauth_cookie_client.py --help > /dev/null

# install bun packages
RUN bun install && sha256sum bun.lock | awk '{print $1}' > node_modules/.processing-bun-lock-hash

# Commit SHA for "Processing: Startup" logs (no .git in image; set via CI build-arg).
ARG GIT_SHA=unknown
ENV GIT_SHA=$GIT_SHA

CMD ["bun", "run", "/processing/index.ts"]
