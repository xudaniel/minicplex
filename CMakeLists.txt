cmake_minimum_required(VERSION 3.14)
project(minicplex VERSION 2.0.0 LANGUAGES CXX)

include(GNUInstallDirs)
include(CMakePackageConfigHelpers)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

# 不让编译器把 a*b+c 合成一条 FMA 指令：FMA 少一次舍入，结果和 Java 版、和不支持 FMA 的机器都会差最后一位，
# 进而让单纯形走上另一条路（同一最优值，不同节点数）。关掉后，任何编译器 / CPU 上的计算路径都完全相同。
# MSVC 默认 /fp:precise，本身就不会收缩 FMA。
if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
  add_compile_options(-ffp-contract=off)
endif()
# 源文件是 UTF-8（例子里有中文注释）。MSVC 不加 /utf-8 会按系统代码页解读。
if(MSVC)
  add_compile_options(/utf-8)
endif()

# 内存 / 未定义行为检查：cmake -DMINICPLEX_SANITIZE=ON -DCMAKE_BUILD_TYPE=Debug
option(MINICPLEX_SANITIZE "Build with AddressSanitizer + UndefinedBehaviorSanitizer" OFF)
if(MINICPLEX_SANITIZE)
  add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer -fno-sanitize-recover=all)
  add_link_options(-fsanitize=address,undefined)
endif()

add_library(minicplex_lib
  src/model.cpp
  src/simplex.cpp
  src/branch_and_bound.cpp
  src/presolve.cpp
  src/lp_reader.cpp
  src/mps_reader.cpp
  src/model_io.cpp
  src/solution_io.cpp)
add_library(minicplex::minicplex_lib ALIAS minicplex_lib)
target_include_directories(minicplex_lib PUBLIC
  $<BUILD_INTERFACE:${CMAKE_CURRENT_SOURCE_DIR}/include>
  $<INSTALL_INTERFACE:${CMAKE_INSTALL_INCLUDEDIR}>)
if(MSVC)
  target_compile_options(minicplex_lib PRIVATE /W4)
else()
  target_compile_options(minicplex_lib PRIVATE -Wall -Wextra)
endif()

add_executable(minicplex src/main.cpp)
target_link_libraries(minicplex PRIVATE minicplex_lib)

# 例子
foreach(ex api_demo easy1_bakery easy2_projects hard_production_plan hard_staff_schedule)
  add_executable(${ex} examples/${ex}.cpp)
  target_link_libraries(${ex} PRIVATE minicplex_lib)
endforeach()

# 入门例子（examples/basics）
set(BASICS 01_one_variable 02_two_variables 03_must_be_whole 04_yes_or_no 05_minimize
           06_shadow_price 07_fixed_cost 08_min_max 09_absolute_value 10_infeasible)
foreach(ex ${BASICS})
  add_executable(basics_${ex} examples/basics/${ex}.cpp)
  target_link_libraries(basics_${ex} PRIVATE minicplex_lib)
endforeach()

# 工具：随机模型生成器、批量求解 / 基准
add_executable(minicplex_gen tools/gen_random.cpp)
target_link_libraries(minicplex_gen PRIVATE minicplex_lib)
add_executable(minicplex_bench tools/bench.cpp)
target_link_libraries(minicplex_bench PRIVATE minicplex_lib)

# 测试
enable_testing()
add_executable(minicplex_tests tests/test_solver.cpp)
target_link_libraries(minicplex_tests PRIVATE minicplex_lib)
add_test(NAME unit_tests COMMAND minicplex_tests WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})

# 冒烟测试：每个例子都要能跑通（退出码 0）
foreach(ex api_demo easy1_bakery easy2_projects hard_production_plan hard_staff_schedule)
  add_test(NAME example_${ex} COMMAND ${ex})
endforeach()
foreach(lp production knapsack facility mixed bakery)
  add_test(NAME cli_${lp} COMMAND minicplex --quiet ${CMAKE_SOURCE_DIR}/examples/${lp}.lp)
endforeach()
add_test(NAME cli_p0033 COMMAND minicplex --quiet ${CMAKE_SOURCE_DIR}/examples/p0033.mps)
add_test(NAME cli_flugpl COMMAND minicplex --quiet ${CMAKE_SOURCE_DIR}/examples/flugpl.mps)
foreach(ex ${BASICS})
  add_test(NAME basics_${ex} COMMAND basics_${ex})
endforeach()
# --trace 跟踪输出（学习用）也要能正常运行
add_test(NAME cli_trace COMMAND minicplex --trace ${CMAKE_SOURCE_DIR}/examples/bakery.lp)
add_test(NAME cli_trace_plain COMMAND minicplex --trace --no-presolve --cuts 0 --branch frac ${CMAKE_SOURCE_DIR}/examples/bakery.lp)
# 基准模型全部能解且解可行
add_test(NAME bench_models COMMAND minicplex_bench --quiet ${CMAKE_SOURCE_DIR}/bench/models)

# 安装：命令行、静态库、公开头文件，以及可供 find_package(minicplex) 使用的 CMake 配置。
#   cmake --install build --prefix /usr/local
#   cmake --install build --prefix stage --component runtime   # 只装 minicplex 可执行文件
install(TARGETS minicplex
  RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR}
  COMPONENT runtime)
install(TARGETS minicplex_lib
  EXPORT minicplexTargets
  ARCHIVE DESTINATION ${CMAKE_INSTALL_LIBDIR}
  LIBRARY DESTINATION ${CMAKE_INSTALL_LIBDIR}
  RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR}
  COMPONENT devel)
install(FILES
  include/model.hpp
  include/solver.hpp
  include/lp_reader.hpp
  include/mps_reader.hpp
  include/model_io.hpp
  include/solution_io.hpp
  DESTINATION ${CMAKE_INSTALL_INCLUDEDIR}
  COMPONENT devel)
install(EXPORT minicplexTargets
  FILE minicplexTargets.cmake
  NAMESPACE minicplex::
  DESTINATION ${CMAKE_INSTALL_LIBDIR}/cmake/minicplex
  COMPONENT devel)

configure_package_config_file(
  ${CMAKE_CURRENT_SOURCE_DIR}/cmake/minicplexConfig.cmake.in
  ${CMAKE_CURRENT_BINARY_DIR}/minicplexConfig.cmake
  INSTALL_DESTINATION ${CMAKE_INSTALL_LIBDIR}/cmake/minicplex)
write_basic_package_version_file(
  ${CMAKE_CURRENT_BINARY_DIR}/minicplexConfigVersion.cmake
  VERSION ${PROJECT_VERSION}
  COMPATIBILITY SameMajorVersion)
install(FILES
  ${CMAKE_CURRENT_BINARY_DIR}/minicplexConfig.cmake
  ${CMAKE_CURRENT_BINARY_DIR}/minicplexConfigVersion.cmake
  DESTINATION ${CMAKE_INSTALL_LIBDIR}/cmake/minicplex
  COMPONENT devel)
