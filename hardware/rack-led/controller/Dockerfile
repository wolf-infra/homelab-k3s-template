# Cross-compiles on the build machine's own platform: no QEMU for the arm64 image
FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /rack-led .

FROM scratch
COPY --from=build /rack-led /rack-led
USER 65534
ENTRYPOINT ["/rack-led"]
