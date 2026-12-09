FROM golang:1.26-alpine AS build
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /rack-led .

FROM scratch
COPY --from=build /rack-led /rack-led
USER 65534
ENTRYPOINT ["/rack-led"]
