# syntax=docker/dockerfile:1
#
# minicplex — reproducible Linux build, test, and runtime images.
#
#   docker build --target test    -t minicplex:test .
#   docker build --target dev     -t minicplex:dev  .
#   docker build --target runtime -t minicplex      .          # default target
#
#   docker run --rm minicplex /opt/minicplex/examples/bakery.lp
#   docker run --rm -v "$PWD:/work:ro" minicplex model.lp
#   docker run --rm -it minicplex:dev

ARG UBUNTU_VERSION=24.04
ARG UBUNTU_DIGEST=sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09

# ---------------------------------------------------------------------------
# toolchain: compilers and language runtimes used by C++, Java, and Python
# ---------------------------------------------------------------------------
FROM ubuntu:${UBUNTU_VERSION}@${UBUNTU_DIGEST} AS toolchain

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    PYTHONDONTWRITEBYTECODE=1

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates \
      cmake \
      g++ \
      make \
      openjdk-17-jdk-headless \
      python3 \
 && rm -rf /var/lib/apt/lists/*

# ---------------------------------------------------------------------------
# build: compile the C++ solver and package the Java jar
# ---------------------------------------------------------------------------
FROM toolchain AS build

WORKDIR /src
COPY . .

RUN cmake -S . -B build -DCMAKE_BUILD_TYPE=Release \
 && cmake --build build -j"$(nproc)" \
 && cmake --install build --prefix /opt/minicplex-install --component runtime \
 && java/build.sh --no-test

# ---------------------------------------------------------------------------
# test: C++ ctest, Python/Java unit tests, and C++/Java/Python agreement checks
# ---------------------------------------------------------------------------
FROM build AS test

RUN ctest --test-dir build --output-on-failure \
 && python3 -m unittest discover -s python/tests \
 && python3 -m unittest discover -s viz -p "test_recorder.py" \
 && java/build.sh \
 && tools/compare_examples_java_cpp.sh build java/build/minicplex.jar \
 && tools/compare_examples_py_cpp.sh build \
 && ./build/minicplex_bench bench/models --quiet --csv /tmp/cpp.csv \
 && java -cp java/build/minicplex.jar minicplex.tools.Bench bench/models --quiet --csv /tmp/java.csv \
 && python3 tools/compare_java_cpp.py /tmp/cpp.csv /tmp/java.csv --strict \
 && (cd python && python3 -m minicplex.bench ../bench/models --quiet --csv /tmp/py.csv) \
 && python3 tools/compare_java_cpp.py /tmp/cpp.csv /tmp/py.csv --strict --label Python

CMD ["bash"]

# ---------------------------------------------------------------------------
# dev: interactive image with sources, toolchain, and built artifacts
# ---------------------------------------------------------------------------
FROM build AS dev

CMD ["bash"]

# ---------------------------------------------------------------------------
# runtime: slim CLI image (default target)
# ---------------------------------------------------------------------------
FROM ubuntu:${UBUNTU_VERSION}@${UBUNTU_DIGEST} AS runtime

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

# Ubuntu's base image already ships libstdc++6, which is all the C++ binary needs.
RUN useradd --system --create-home --home-dir /home/minicplex --shell /usr/sbin/nologin minicplex \
 && mkdir -p /work \
 && chown minicplex:minicplex /work

LABEL org.opencontainers.image.source="https://github.com/xudaniel/minicplex" \
      org.opencontainers.image.description="A tiny, readable LP / MIP solver" \
      org.opencontainers.image.licenses="MIT"

COPY --from=build /opt/minicplex-install/bin/minicplex /usr/local/bin/minicplex
COPY examples /opt/minicplex/examples

USER minicplex
WORKDIR /work

ENTRYPOINT ["minicplex"]
CMD ["--help"]
