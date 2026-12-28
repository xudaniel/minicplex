cmake_minimum_required(VERSION 3.14)
project(minicplex_consumer LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(minicplex 2.0 REQUIRED)

add_executable(minicplex_consumer main.cpp)
target_link_libraries(minicplex_consumer PRIVATE minicplex::minicplex_lib)
