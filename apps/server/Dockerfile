# syntax=docker/dockerfile:1
# Nostalgia Server in one container: up to 8 servers of Counter-Strike 1.6, Half-Life and Day of Defeat (Xash3D FWGS,
# Metamod-P and AMX Mod X), Quake III Arena (ioquake3) and Enemy Territory (ET: Legacy), the web page that runs them, on
# port 8080, and the play pages that join them from a browser. The games' own files are never in the image: the page
# downloads them into the /data volume, or you mount yours there, such as a folder holding valve and cstrike at
# /data/game. Every server of a game reads the same files.
# Build from the repository root (Linux x64 only, the engine's and SteamCMD's platform):
#   docker build --platform linux/amd64 -f apps/server/Dockerfile -t nostalgia-game-server .
#   docker run -d -p 8080:8080 -p 27015-27022:27015-27022/udp -p 27023:27023/tcp -p 27023:27023/udp -v nostalgia-game-server:/data nostalgia-game-server
# CI has already fetched Xash3D's engine and the map pack and built AMX Mod X when it builds the image, so it passes
# those folders in place of the engine, maps and amxx stages (--build-context engine=<folder> --build-context
# maps=<folder> --build-context amxx=<folder>). The build still downloads ioquake3 and ET: Legacy from our forks'
# releases on GitHub, and DepotDownloader from its own.

# AMX Mod X, Metamod-P and the bundled plugins, built as CI builds them: on the oldest supported Ubuntu, so the
# libraries ask for no newer C library than most systems have.
FROM ubuntu:22.04 AS amxx-build
RUN apt-get update -qq \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
    ca-certificates clang git python3 zlib1g-dev \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /nostalgia
COPY apps/server/native native
RUN python3 native/build.py

FROM scratch AS amxx
COPY --from=amxx-build /nostalgia/build/amxx-linux-x64 /

# The engine, CS server module and YaPB src/main/engine-pin.ts pins, stamped for the volume.
FROM node:24-bookworm-slim AS engine-download
WORKDIR /repo/apps/server
COPY packages/protocol/src/releases.ts packages/protocol/src/website.ts /repo/packages/protocol/src/
COPY apps/server/package.json ./
COPY apps/server/scripts scripts
COPY apps/server/src src
RUN node scripts/install-engine.ts /engine

FROM scratch AS engine
COPY --from=engine-download /engine /

# The build of ioquake3 src/games/quake3/engine-pin.ts pins, stamped for the volume.
FROM node:24-bookworm-slim AS quake3-engine-download
WORKDIR /repo/apps/server
COPY packages/protocol/src/releases.ts packages/protocol/src/website.ts /repo/packages/protocol/src/
COPY apps/server/package.json ./
COPY apps/server/scripts scripts
COPY apps/server/src src
RUN node scripts/install-quake3-engine.ts /quake3-engine

FROM scratch AS quake3-engine
COPY --from=quake3-engine-download /quake3-engine /

# The build of ET: Legacy src/games/et/engine-pin.ts pins, stamped for the volume.
FROM node:24-bookworm-slim AS et-engine-download
WORKDIR /repo/apps/server
COPY packages/protocol/src/releases.ts packages/protocol/src/website.ts /repo/packages/protocol/src/
COPY apps/server/package.json ./
COPY apps/server/scripts scripts
COPY apps/server/src src
RUN node scripts/install-et-engine.ts /et-engine

FROM scratch AS et-engine
COPY --from=et-engine-download /et-engine /

# The same build with OpenArena's game code, which src/games/openarena/packs-pin.ts pins.
FROM node:24-bookworm-slim AS openarena-engine-download
WORKDIR /repo/apps/server
COPY packages/protocol/src/releases.ts packages/protocol/src/website.ts /repo/packages/protocol/src/
COPY apps/server/package.json ./
COPY apps/server/scripts scripts
COPY apps/server/src src
RUN node scripts/install-openarena-engine.ts /openarena-engine

FROM scratch AS openarena-engine
COPY --from=openarena-engine-download /openarena-engine /

# Nostalgia's map pack: the release scripts/fetch-maps.ts pins, checked by its SHA-256.
FROM node:24-bookworm-slim AS maps-download
WORKDIR /repo/apps/server
COPY packages/protocol/src/maps.ts packages/protocol/src/releases.ts packages/protocol/src/webPlay.ts packages/protocol/src/website.ts \
  /repo/packages/protocol/src/
COPY apps/server/package.json ./
COPY apps/server/scripts scripts
COPY apps/server/src src
RUN node scripts/fetch-maps.ts /map-pack

FROM scratch AS maps
COPY --from=maps-download /map-pack /

# The web page and its server.
FROM node:24-trixie-slim AS app
WORKDIR /repo/apps/server
COPY packages/theme /repo/packages/theme
COPY apps/server/package.json apps/server/package-lock.json ./
# The desktop app's Electron is a build dependency here, never run.
RUN ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci --no-audit --no-fund
COPY apps/server/scripts scripts
COPY apps/server/src src
# Tower Defence's tablet is made from the host's own game files as a server starts.
COPY apps/server/native/flag native/flag
COPY apps/server/native/tablet native/tablet
# Direct play uses the shared content protocol and WebTransport session limits.
COPY packages/protocol /repo/packages/protocol
COPY packages/content /repo/packages/content
COPY apps/play/src/server /repo/apps/play/src/server
COPY tsconfig.base.json /repo/tsconfig.base.json
RUN npm run build:web && node scripts/image-parts.ts dist-web /parts
FROM app AS runtime-deps
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund

# The play page (apps/play): the web client's game screen and the server side behind it, with the engine's files from
# npm and the Counter-Strike client's from jsDelivr, checked against their pins. It is built in the repository's root
# workspace from the parts of the web app the game uses.
FROM node:24-bookworm-slim AS play-build
WORKDIR /repo
COPY package.json package-lock.json .npmrc tsconfig.base.json ./
COPY apps/web/package.json apps/web/tsconfig.json apps/web/
COPY apps/play/package.json apps/play/
COPY packages packages
COPY tools/dev-bridge/package.json tools/dev-bridge/
COPY tools/dev-content/package.json tools/dev-content/
COPY tools/map-pictures/package.json tools/map-pictures/
# Only the play page's packages. No install scripts: the root's would set up git hooks with a husky it doesn't install
# here, and none of these packages needs one.
RUN npm ci --workspace @nostalgia/play --ignore-scripts --no-audit --no-fund
COPY apps/web/app/globals.scss apps/web/app/
COPY apps/web/components/Icons.tsx apps/web/components/
COPY apps/web/components/et apps/web/components/et
COPY apps/web/components/game apps/web/components/game
COPY apps/web/components/join apps/web/components/join
COPY apps/web/components/openarena apps/web/components/openarena
COPY apps/web/components/quake3 apps/web/components/quake3
COPY apps/web/components/shared apps/web/components/shared
COPY apps/web/lib/et apps/web/lib/et
COPY apps/web/lib/game apps/web/lib/game
COPY apps/web/lib/openarena apps/web/lib/openarena
COPY apps/web/lib/quake3 apps/web/lib/quake3
COPY apps/web/lib/shared apps/web/lib/shared
COPY apps/server/src apps/server/src
COPY apps/server/scripts/entry.ts apps/server/scripts/image-parts.ts apps/server/scripts/
COPY apps/play apps/play
COPY apps/site/public/maps apps/site/public/maps
COPY apps/site/src/assets/shots/game/classic-bomb-planted.webp apps/site/src/assets/shots/game/
RUN npm run build --workspace @nostalgia/play -- /play && node apps/server/scripts/image-parts.ts /play /parts

FROM scratch AS play
COPY --from=play-build /parts /

# SteamCMD, which downloads the game data. Its first run updates it from Steam, which sometimes takes more than one try
# (as in CI's game-data job), so the image ships it updated and a container's first run doesn't depend on that.
FROM debian:bookworm-slim AS steamcmd
RUN apt-get update -qq \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends ca-certificates curl lib32gcc-s1 \
  && mkdir -p /opt/steamcmd \
  && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz | tar -xz -C /opt/steamcmd
RUN for attempt in 1 2 3 4 5; do \
      /opt/steamcmd/steamcmd.sh +quit && break; \
      if [ "$attempt" = 5 ]; then exit 1; fi; \
      echo "SteamCMD update failed (attempt $attempt of 5), trying again."; sleep 10; \
    done

# SteamRE's DepotDownloader, which signs a host in to Steam with a QR code and downloads a game they own (Quake III
# Arena). It is GPL-2.0: its licence is in its archive, and its source goes beside it.
FROM debian:bookworm-slim AS depotdownloader
ADD --checksum=sha256:a999dec66b4850fc961bd50366696d23c2d0fad7b18790e6a5647b2f19097a53 \
  https://github.com/SteamRE/DepotDownloader/releases/download/DepotDownloader_3.4.0/DepotDownloader-linux-x64.zip /tool.zip
ADD https://github.com/SteamRE/DepotDownloader.git#c553ef4d60c00a4f5fd16c9fe017f569001589ff /opt/depotdownloader/source
RUN apt-get update -qq \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends unzip \
  && unzip -q /tool.zip -d /opt/depotdownloader \
  && chmod 755 /opt/depotdownloader/DepotDownloader

FROM node:24-trixie-slim
# tini passes stop signals to Nostalgia Server, which stops the game server cleanly. SteamCMD is a 32-bit program.
# DepotDownloader needs the C++ library and OpenSSL.
RUN apt-get update -qq \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends ca-certificates lib32gcc-s1 libssl3t64 libstdc++6 tini \
  && rm -rf /var/lib/apt/lists/*
RUN mkdir /data && chown node:node /data
# Every copy is a layer of its own (--link), whatever the ones before it hold, so an update downloads only those that
# changed. What changes least comes first. 1000 is the user node: a linked copy can't look names up.
COPY --link --from=steamcmd --chown=1000:1000 /opt/steamcmd /opt/steamcmd
COPY --link --from=depotdownloader /opt/depotdownloader /opt/depotdownloader
USER node
# It has to start as the user that runs it. What it keeps in its home isn't wanted in the image.
RUN mkdir /tmp/tool && HOME=/tmp/tool XDG_DATA_HOME=/tmp/tool /opt/depotdownloader/DepotDownloader --version && rm -r /tmp/tool
COPY --link --from=maps / /opt/nostalgia-game-server/map-pack
COPY --link --from=engine / /opt/nostalgia-game-server/engine-v1
COPY --link --from=quake3-engine / /opt/nostalgia-game-server/quake3-engine-v1
COPY --link --from=et-engine / /opt/nostalgia-game-server/et-engine-v1
COPY --link --from=openarena-engine / /opt/nostalgia-game-server/openarena-engine-v1
COPY --link --from=amxx / /opt/nostalgia-game-server/amxx-linux-x64
COPY --link --from=runtime-deps /repo/apps/server/node_modules /opt/nostalgia-game-server/node_modules
# Render the login symbols as PNGs using the same native renderer that builds the app icons.
COPY --link --from=app /repo/apps/server/node_modules/@resvg /opt/nostalgia-game-server/node_modules/@resvg
COPY --link LICENSE /opt/nostalgia-game-server/LICENSE
# The two builds, in the parts scripts/image-parts.ts makes of them, with the code last.
COPY --link --from=play /engines /opt/nostalgia-game-server/play
COPY --link --from=app /parts/skies /opt/nostalgia-game-server
COPY --link --from=play /maps /opt/nostalgia-game-server/play
COPY --link --from=play /pictures /opt/nostalgia-game-server/play
COPY --link --from=app /parts/pictures /opt/nostalgia-game-server
COPY --link --from=play /code /opt/nostalgia-game-server/play
COPY --link --from=app /parts/code /opt/nostalgia-game-server
# The release's version, which the site's server list shows; CI passes it when it publishes the image.
ARG VERSION=dev
ENV NOSTALGIA_VERSION=$VERSION \
    NOSTALGIA_DATA=/data \
    NOSTALGIA_ENGINE=/opt/nostalgia-game-server/engine-v1 \
    NOSTALGIA_QUAKE3_SEED=/opt/nostalgia-game-server/quake3-engine-v1 \
    NOSTALGIA_ET_SEED=/opt/nostalgia-game-server/et-engine-v1 \
    NOSTALGIA_OPENARENA_SEED=/opt/nostalgia-game-server/openarena-engine-v1 \
    NOSTALGIA_AMXX=/opt/nostalgia-game-server/amxx-linux-x64 \
    NOSTALGIA_MAP_PACK=/opt/nostalgia-game-server/map-pack \
    NOSTALGIA_STEAMCMD=/opt/steamcmd/steamcmd.sh \
    NOSTALGIA_WEB_PORT=8080
VOLUME /data
# Native games use UDP 27015-27022. All games share 27023 for WebTransport, status and downloads.
EXPOSE 8080/tcp 27015-27023/udp 27023/tcp
# Bash asks by itself: starting Node for it took far more work than the answer, twice a minute.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/$NOSTALGIA_WEB_PORT && printf 'GET /healthz HTTP/1.0\\r\\n\\r\\n' >&3 && read -r _ status _ <&3 && [ \"$status\" = 200 ]"]
ENTRYPOINT ["tini", "--"]
CMD ["node", "/opt/nostalgia-game-server/web.cjs"]
