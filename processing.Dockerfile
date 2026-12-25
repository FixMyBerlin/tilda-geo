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
# Lets the topic Lua run in several threads, off by default. Made for this osm2pgsql version: processing/osm2pgsql/README.md
COPY processing/osm2pgsql/parallel-lua.patch /patches/
RUN git clone --depth 1 --branch ${OSM2PGSQL_VERSION} https://github.com/osm2pgsql-dev/osm2pgsql.git /src && \
  git -C /src apply /patches/parallel-lua.patch && \
  cmake -S /src -B /build -DWITH_LUAJIT=ON -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTS=OFF && \
  cmake --build /build -j"$(nproc)" --target osm2pgsql

FROM debian:trixie AS testing
WORKDIR /processing

# LuaJIT, the same Lua that osm2pgsql runs the topics with (see `osm2pgsql_luajit`), so the tests can use FFI.
# "luarocks" (Lua package manager) – https://luarocks.org/
# libluajit-5.1-dev: headers, luarocks compiles some packages (e.g. LuaFileSystem) against them.
# curl: LuaLS download in typecheck-lua-in-container.ts.
RUN apt update && apt install -y luajit libluajit-5.1-dev luarocks curl && \
    luarocks config --scope system lua_version 5.1 && \
    luarocks config --scope system lua_interpreter luajit && \
    luarocks config --scope system variables.LUA_INCDIR /usr/include/luajit-2.1

# `busted` is our testing framework https://lunarmodules.github.io/busted/
# `inspect` is to print / inspect tables https://github.com/kikito/inspect.lua
# `penlight` is to add python like helpers to lua https://lunarmodules.github.io/Penlight/, https://github.com/lunarmodules/Penlight, https://luarocks.org/modules/tieske/penlight
# `dkjson` is to read JSON http://dkolf.de/dkjson-lua/, https://luarocks.org/modules/dhkolf/dkjson
#
# REMINDER: `docker compose build processing` is required to install new packages
RUN luarocks install busted && \
    luarocks install inspect && \
    luarocks install penlight && \
    luarocks install dkjson

# bun: Lua typecheck runner (`typecheck-lua-in-container.ts`) and pseudo-tags file for the tests; inherited by `processing`.
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/bunx

# Packages for the TypeScript that the Lua tests run (`buildPseudoTagsFile.ts`)
COPY processing/package.json processing/bun.lock processing/bunfig.toml ./
RUN bun install --frozen-lockfile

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
# The LuaJIT osm2pgsql in /usr/local/bin comes before the Debian one in PATH.
RUN apt update && \
  apt install -y -t trixie-backports osm2pgsql osmium-tool curl && \
  apt install -y wget python3-pyosmium && \
  ln -s /usr/lib/python3-pyosmium/pyosmium-up-to-date /usr/local/bin/ && \
  apt upgrade -y
COPY --from=osm2pgsql_luajit /build/osm2pgsql /usr/local/bin/osm2pgsql

# 'data' folder is root
RUN mkdir /data

# copy the source code
COPY processing /processing/

# `bun fmt` config for dev `generateTypes`. Not in `/processing`, which is a bind mount in dev.
COPY bunfig.toml /bunfig.toml

# install bun packages
RUN bun install && sha256sum bun.lock | awk '{print $1}' > node_modules/.processing-bun-lock-hash

# Commit SHA for "Processing: Startup" logs (no .git in image; set via CI build-arg).
ARG GIT_SHA=unknown
ENV GIT_SHA=$GIT_SHA

CMD ["bun", "run", "/processing/index.ts"]
