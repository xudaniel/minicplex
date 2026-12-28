# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [未发布]

### 覆盖割与树内割平面
- 0-1 背包行上生成最小覆盖割，并在系数和容量为整数时做顺序提升；`>=` 行和负系数先改写成标准背包形式。割对每个整数可行点做了有效性检验
- 根节点每一轮同时分离覆盖割和 Gomory 割；搜索树的浅层节点上继续生成局部割（深度、每节点个数、是否改进界都有上限），界没有改进就撤回
- `--cuts K` 仍是总开关（默认 2，0 为关闭），现在同时控制覆盖割和树内割
- C++、Java、Python 三边计算路径保持一致；可视化预设里木工坊 11→3 个节点、背包 27→3 个节点
- 已知局限仍在：整数变量无界且 LP 界沿射线不变时，分支定界仍可能碰到节点上限。这次构造的无界整数小题在默认设置下已经能证完，没有稳定复现出原先的 NodeLimit 例子

### v2.1 文件与输入输出
- 读取 MPS（自由格式与固定列格式）：`NAME`、`OBJSENSE` / `OBJNAME`、`ROWS`、`COLUMNS`（含 `INTORG` / `INTEND`）、`RHS`、`RANGES`、`BOUNDS`、`ENDATA`；命令行按 `.mps` 扩展名自动选择，也可用 `--mps` / `--lp` 强制指定
- LP 与 MPS 的双边范围约束（如 `-2 <= x + y <= 5`，以及 MPS `RANGES`）在模型层记为 `Sense::RANGE`
- 命令行 `--sol FILE` 写出 CPLEX 风格 `.sol`（XML），`--json [FILE]` 写出 JSON 解
- C++ / Java / Python 同步实现；测试覆盖范围约束、MPS 读写、`.sol` / JSON，以及 MIPLIB 小题 `p0033`（最优 3089）和 `flugpl`（最优 1201500）
- 求解器可视化把范围约束画成两条边；网站打包脚本把新的 Python 读写模块一并放进 `/viz/`

### 发布与分发
- CI 增加 Docker 任务：每次提交构建并验证 `Dockerfile` 的 `test` 与 `runtime` 目标
- 新增 `.github/workflows/docker-publish.yml`：打 `v*` 标签或发布 GitHub Release 时，把 runtime 镜像以 linux/amd64 和 linux/arm64 推到 `ghcr.io/xudaniel/minicplex`（用 `GITHUB_TOKEN`，不在仓库里创建 tag）
- `CMakeLists.txt` 增加 `install()`：安装 `minicplex`、`minicplex_lib`、公开头文件和 `find_package(minicplex)` 配置
- CI 增加 Windows 编译与测试；MSVC 使用 `/utf-8`
- Python 包版本与 `__version__` 改为 `2.0.0`，并补上 classifiers / URL；Java `pom.xml` 补上许可证、SCM 和项目 URL

### Docker
- 新增多阶段 `Dockerfile` 和 `.dockerignore`：`test` 目标在 Ubuntu 24.04 上编译并运行 C++ / Java / Python 测试，`dev` 目标提供交互式开发环境，默认 `runtime` 目标是只含 `minicplex` 命令行的精简镜像

### 个人项目免责声明
- 新增中英双语 `DISCLAIMER.md`：个人身份、与 IBM 及其竞争对手无关、个人观点、不是 CPLEX、商标、不提供担保
- README 中英文版顶部、许可证小节和在线课首页底部都加上了简短声明并链接到完整声明

## [2.0.0] - 2026-11-29

第二个正式版本。1.0 以来的全部工作：求解器更快、能给出影子价格，有了逐行移植的 Java 版和 Python 版，
有了 Java 课和 Python 课（Python 课有网页版和英文版），还能在浏览器里一步一步看求解器怎么算。
开发期间这些内容在 PRD 里叫 v1.1，最终作为 2.0.0 发布。发布说明见 [docs/releases/v2.0.0.md](docs/releases/v2.0.0.md)。

### 版本号
- 三个命令行程序的横幅改为 `minicplex 2.0`；CMake、`java/pom.xml`、`python/pyproject.toml`、`minicplex.__version__` 都改为 2.0（.0）
- 路线图顺延：MPS / 解文件 / 范围约束 → v2.1，覆盖割和树内割平面 → v2.2，修正单纯形 + 稀疏 LU → v3.0（PRD、ABOUT 同步）

### 对拍又抓到 HiGHS 一处错误
- CI 种子 77 的第 229 题：HiGHS（开预处理）把整数规划报成“最优 −1489.17”，把 LP 松弛报成“不可行”；关掉预处理后两者都是“无界”。minicplex 报“不可行或无界”
- 用精确有理数验证了证书：整数点 x0 可行，沿整数射线（x2、x5 各 +6）一直可行，目标每步减少 42，所以确实无界，minicplex 正确
- `tools/fuzz_vs_highs.py`：按 Meyer 定理判断时，开预处理的 HiGHS 说松弛不是无界，就关掉预处理再问一次（和 OR-Tools GLOP 的处理一样）

### 求解器可视化：在浏览器里看它怎么算
- 新增 https://xudaniel.github.io/minicplex/viz/ （`viz/`）：真正的求解器（Python 版，Pyodide）在浏览器里运行，按 trace 一行一步回放；默认英文，右上角切换中文
- 两个变量时画出可行域、约束、整数点、单纯形路径、当前节点被分支切出的区域、Gomory 割和目前最好的方案；更多变量时每个变量一根条；分支定界树随步骤长出（✂ 剪枝、✕ 不可行、★ 新的最好方案，点节点可跳转）
- 每一步配一句大白话解释；求解器的中文 trace 在英文页面上逐句译成英文
- 6 个例子（`viz/presets.json`）：面包店 LP、面包店整数版（一个割就解完）、只用分支定界、木工坊（11 个节点）、没有整数点的直线（7 个节点证明无解）、背包（27 个节点）；结果与 C++ 版逐项相同（状态、目标值、节点数、迭代次数）
- 可以改模型和设置（预处理、割平面、分支规则、只解 LP），手机上也能用
- **求解器一行没改**：`viz/recorder.py` 只在求解期间把 `LPEngine`、`_Node`、`_Run` 换成记录用的子类；`test_recorder.py` 保证记录时的节点数和迭代次数与普通求解相同（例子、基准模型、60 道随机题、三套设置）；`test_viz.py` 在真浏览器里把每个例子解一遍、走到最后，并检查英文页面没有漏翻的中文
- CI：Python 任务跑 `test_recorder.py`；Pages 任务构建 `/viz/` 并在浏览器里跑 `test_viz.py`，通过才发布
- README 中英文新增“看它怎么想”一节和截图（`docs/assets/visualizer.png`、`visualizer.zh.png`）

### 关于本项目（ABOUT.md）
- 新增 `ABOUT.md`：缘起、它是什么 / 不是什么、四条设计原则、适合谁、历程、数字一览、怎么保证算得对、路上的意外收获、局限、路线图、常见问题、致谢
- 中文 README 加回按需跳转的“完整目录”；“功能一览”的“语言”一栏补上 Python 版；中英文 README 导航都链接 ABOUT

### 仓库首页改为英文优先
- `README.md` 现在是英文版，中文版改名为 `README.zh.md`，两页顶部互相切换；仓库里指向这两个文件的链接都已同步
- 「与 IBM 无关、CPLEX 是 IBM 商标」的说明移到 README 开头；中文版补上了这句说明
- 与求解器无关的 `learning/` 材料（Hash 与傅里叶、补班 agent、行程 agent）移到 README 末尾的附录，文件和网址不变
- 网站根地址 https://xudaniel.github.io/minicplex/ 改为默认打开英文 Python 课
- 新增社交分享图 `docs/assets/social-preview.png`

### 学习材料：旅行行程 agent，一句话改行程
- 新增 `learning/itinerary-agent/`（和求解器无关，用 OR-Tools CP-SAT）：补班 agent 的五站流水线，会计的题换成带时间窗的排程；三天虚构行程、十个景点，规则有路上 30 分钟、已买票的时段、午饭、每天最多两个区
- 逐站打印并给每一站打 ✓（开门后到、关门和收工前玩完、相邻两站隔够 30 分钟）；支持单句、`--all`、`-i` 和 `--lang en`
- `test_itinerary_agent.py` 中英文各一套（共 10 个）：原计划 60、睡懒觉 60、第二天五点回 53、退天守阁 56、必去动物园 58，以及反问、拒绝、要确认和两个拿掉规则的翻车现场；中英文 README 顶部互切

### 学习材料：补班 agent，一句话到方案的五步
- **英文版**：`--lang en` 切换整条流水线的说法和输出（英文句子也能读成改动单），模型和数字只有一份；新增 `README.md`，中英文 README 顶部可以互相切换；测试中英文各跑一套，两边数字必须一致
- 新增 `learning/staffing-agent/`（和求解器无关，求解用 OR-Tools）：护士长的一句话经过助理 `parse`、门卫 `guard`、会计 `solve`、老师傅 `sanity`、秘书 `explain` 五站，得到补班方案、费用和审批人；数字是虚拟诊所的自编数字
- `walkthrough.py` 逐站打印输入、输出和核对算式，支持单句、`--all`（主角、三个翻车现场、四道考考你）和 `-i` 交互
- `test_staffing_agent.py` 覆盖 11 种说法（678、656、641、600、520、753，以及反问、拒绝、要确认、罚金为 1 时什么都不排）；没装 OR-Tools 时整组跳过，未接入 CI

### 学习材料：手写 Hash 和傅里叶
- 新增 `learning/hash-fourier/`（和求解器无关）：纯 C 手写 SHA-256（`hash_demo.c`，`--trace` 逐轮追踪雪崩效应）、FNV-1a（`simple_hash.c`，另有 Python 版）、傅里叶变换的 DFT（`fourier.c`）和 FFT（`fft.c`）；只用 `<stdio.h>`，`sin`、`cos`、开方都是手写的
- 互动小课 `course/index.html`：八个实验（指纹、雪崩、六十四轮、撞车、混音、探针、对半拆、回得去吗），每个先猜再动手，单个文件，手机可用
- `tests/course_test.js` 把课程页面里的算法取出来，和 C 版的结果逐项对比
- 傅里叶游戏厅 `arcade/index.html`：四个小游戏（调音、认谱、寻频、画圆），十二颗星，带音效、计时、连对和成绩榜，单个文件，中英文可切换；`arcade/test.js` 检查算法和出题逻辑
- 哈希游戏厅 `arcade/hash.html`：两个小游戏（挖矿、撞车赌局），六颗星，同样带音效和成绩榜，单个文件，中英文可切换；`arcade/hash_test.js` 检查 SHA-256、挖矿和撞车
- 上线 https://xudaniel.github.io/minicplex/hash-fourier/ ：新增首页 `learning/hash-fourier/index.html`，连着互动课和两个游戏厅并显示各自的进度；三个页面底部加回首页的链接；`pages.yml` 发布前先跑三个核对脚本（脚本失败时现在会返回非零退出码）

### Python 课第 19 课：为什么知道这是最优解
- 新增第 19 课（中英文）：影子价格怎么证明上限（对偶证书）、分支定界的“两头夹”和间隙、零和博弈的保底和封顶、容差和提前停止；练习里手写证书检查，并给点球博弈证明最优；含一道 🤔 先猜后跑
- Python 课共 27 节；进阶改为 13～19

### Python 课英文版
- 26 课全部译成英文（`python/tutorial/en/`）：课文、练习、参考答案、两级提示、判分信息和常见错误说明都是英文；`python3 python/tutorial/en/run.py A01`
- 网页版新增 https://xudaniel.github.io/minicplex/python/en/ ，右上角一键切换中英文（停在同一课）；两个版本的代码和进度分开保存，共用同一份 Pyodide
- 英文版练习由 `make_exercises.py --lang en` 从英文答案生成；CI 对英文版做和中文版同样的检查，发布前在浏览器里把两个版本都跑一遍

### Python 课：卡住时有人帮
- **常见错误自动说明**：答案不对时，判分会多给一句原因（该用 `//` 却用了 `/`、忘了 `return`、差了 1、中英文标点不同、list 和 tuple、顺序不对……）；代码抛异常时也会解释是什么错
- **分级提示**：全部 26 课、每个要写的函数两级提示（先给方向，再给接近代码的写法），`run.py 02 --hint` / `--hint 2`，网页上 💡 提示 按钮；CI 检查每个挖空的函数都有提示
- **🤔 先猜后跑**：A2、A6、A7、第 3、14、16 课各加一道“先猜结果再运行”的题
- 第 10 课新增按显示宽度对齐（`unicodedata.east_asian_width`），第 12 课的选课表中英文混排终于对齐了
- `run.py all` 改为打印进度表（每课一行进度条），`--verbose` 打印全部细节

### Python 课进阶 13～18
- 新增 6 课：读懂报错和调试（第一道“找 bug”练习：五个能跑但答案错的函数）、函数进阶（`*args`、`**kwargs`、拆包、闭包）、装饰器（`@property`、`@dataclass` 的原理，`retry`、`memoize` 与 `lru_cache`）、生成器和迭代器、文件和数据（pathlib、CSV、JSON）、命令行程序和打包（argparse、`python -m`、pyproject、pip、虚拟环境）
- `make_exercises.py` 支持“找 bug”题：答案后加 `# ===` 和注释掉的有 bug 的版本；`run.py all` 在练习文件跑不起来时退出码 2
- Python 课共 26 节；网页版目录新增“进阶”一栏

### 网页版 Python 课
- 新增 https://xudaniel.github.io/minicplex/python/ ：课文、编辑器、自动判分在同一页，Python 在浏览器里运行（Pyodide，放在 Web Worker 里，死循环可以一键停止），不用安装、不用注册，手机上分“课文 / 练习”两个标签
- 写的代码和完成进度自动保存在浏览器里；出错时用中文指出第几行、什么错、常见原因
- Python 运行时随网站一起发布（另有 jsDelivr / unpkg 备用），打不开 CDN 的地方也能用
- `python/tutorial/make_web.py` 从同一套课文和练习生成；新增 `.github/workflows/pages.yml`：每次先在无头 Chromium 里跑完每一课的答案和练习（`web/test_site.py`），通过才发布

### Python 版
- 新增 `python/`：整个求解器逐行移植到纯 Python（3.9+，只用标准库）——单纯形内核、预处理、Gomory 割、可靠性分支、LP 读写、命令行 `python -m minicplex`（含 `--trace`、`--duals`）、批量求解 `python -m minicplex.bench`（CSV 与 C++ 同格式）、15 个例子（中文注释与 C++ 逐句对应）、20 个 `unittest` 测试
- 建模用运算符重载，写法和 C++ 几乎一样：`m.add_constr(2 * x + 3 * y <= 12, "budget")`；`Params`、`Result` 是 dataclass，`Status` 是 enum
- 一致性：15 个例子输出与导出的 `.lp` 和 C++ 逐字相同；`--trace` 逐行相同；13 个基准模型和 650 道随机题（混合整数、纯 LP、多维背包）的状态、目标值、节点数、迭代次数全部相同
- 逐位一致需要的细节集中在 `python/minicplex/jmath.py`：C++ 式四舍五入（Python 的 `round` 是一半取偶）、保留 `-0.0` 符号且接受无穷大的 `ceil`/`floor`、和 Java 一样的 `min(0.0, -0.0)`、节点队列里 `-0.0` 排在 `0.0` 前面
- 可以 `pip install ./python` 安装（命令 `minicplex-py`）；不安装也能直接运行例子
- 新工具 `tools/compare_examples_py_cpp.sh`；`tools/compare_java_cpp.py` 新增 `--label`；CI 新增 Python 任务（3.9／3.13），每次提交逐题逐步对比

### 用 minicplex 学 Python
- 新增 `python/tutorial/`：20 节中文 Python 课。入门 A1～A8（print 和 f-string、变量、判断、循环、函数、列表、字符串、小项目“挑水果”）；正式课 01～12（模块和 import、小数误差、列表推导式、类、运算符重载和不可变对象、dataclass 和 enum、字典和集合、排序和堆、异常、文本处理、测试、综合项目“选课助手”），例子全部取自 Python 版源代码
- 每课一道自动判分的练习（✅ / ❌ / ⏳）；`python3 python/tutorial/run.py A01` 运行，`run.py` 本身是 Python，Windows 也能直接用；练习由 `make_exercises.py` 从答案挖空生成
- CI 在 Python 3.9 / 3.13 上运行全部参考答案，检查练习和答案同步，并确认挖空的练习只会显示“没写”而不会报错

### Java 零基础入门（A1～A8）
- `java/tutorial/` 新增 8 节零基础小课，每节 10～20 分钟、只学一件事：让程序说话、变量和计算、做判断、重复做事、自己写方法、数组、字符串，最后是小项目“挑水果”（两层循环试遍所有买法，再和 minicplex 求解器对答案）
- 每节一道自动判分的练习和参考答案；`run.sh A01`（或 `A1`）运行，`run.sh all` 包括入门小课；CI 照样运行全部参考答案

### 用 minicplex 学 Java
- 新增 `java/tutorial/`：12 课中文 Java 课（第一个程序、基本类型与小数误差、数组、类、不可变对象、record 与 enum、集合、lambda 与比较器、异常、字符串、包与测试、综合项目“选课助手”），例子全部取自本项目源代码
- 每课一道能自动判分的练习（✅ / ❌ / ⏳），`java/tutorial/run.sh 01` 运行；参考答案在 `solutions/`，练习由 `make_exercises.py` 从答案挖空生成
- CI 在 JDK 17 / 21 上运行全部参考答案，并检查练习和答案同步
- 写教程时发现并修复：`LinExpr.terms()` 直接返回内部 `TreeMap`，外部可以改动“不可变”表达式；现在返回只读视图

### Java 版
- 新增 `java/`：整个求解器逐行移植到 Java 17（零依赖）——单纯形内核、预处理、Gomory 割、可靠性分支、LP 读写、命令行（含 `--trace`）、`Bench`／`Gen` 工具、15 个例子（中文注释与 C++ 逐句对应）、40 项测试
- 构建：`java/build.sh`（只用 javac + jar，不联网）或 `mvn -f java/pom.xml package`
- 一致性：15 个例子输出与导出的 `.lp` 逐字相同；`--trace` 逐行相同；13 个基准模型和 2,000 道随机题的状态、目标值、节点数、迭代次数全部相同
- 新工具 `tools/compare_java_cpp.py`、`tools/compare_examples_java_cpp.sh`；CI 新增 Java 任务（JDK 17／21），每次提交逐题逐步对比

### 确定性修复（移植时发现）
- Gomory 割按效力排序、强分支候选排序改用稳定排序；节点队列在“界、深度”都相同时按插入顺序（新的优先）决定。以前效力完全相同的两个割，选哪个取决于标准库的排序实现，换一个标准库（如 macOS 的 libc++）搜索路径可能不同
- C++ 用 `-ffp-contract=off` 编译：新编译器（如 CI 上默认面向 x86-64-v3 的 GCC 15）或 ARM 上的 Clang 会把 `a*b+c` 合成 FMA 指令，舍入不同导致搜索路径不同（CI 上员工排班 4 个节点，本机 11 个）。现在任何编译器和 CPU 上计算路径都相同
- 对拍脚本：HiGHS 自身出错（返回“其他”状态）时，先关掉 HiGHS 预处理重解，再不行就暴力枚举当裁判。CI 种子 18 的第 311 题就是这样：HiGHS 预处理后内部报错，minicplex 判“不可行”，关预处理的 HiGHS 和暴力枚举都确认不可行
- 影响：员工排班例子节点数 8 → 11（最优值 6,571 不变）；多维背包两个基准模型节点数小幅变化；`bench/baseline.csv` 已更新

### 影子价格与进阶建模
- **对偶值输出**：线性规划求解后提供 `Result::duals`（每条约束的影子价格）和 `Result::reducedCosts`（既约成本），命令行 `--duals`。与 HiGHS 对比 100 道随机 LP 全部一致，单元测试用扰动法核对 235 条约束
- 5 个进阶建模例子 `examples/basics/06～10`：影子价格、固定费用（大 M）、最小化最大值、绝对值、不可行时的弹性约束
- README 新增进阶建模讲解、建模技巧速查表、5 道带答案的练习题

### 整数规划提速（PRD 建议 2）
- **可靠性分支**：按伪成本（每单位变化的目标增量）乘积打分选分支变量；尚无观测的变量先做强分支（两侧各试算 40 步对偶单纯形）初始化，两侧都不可行时直接剪掉节点
- **根节点 Gomory 混合整数割**：从单纯形表直接生成，支持有界变量和整数松弛变量；按效力、平行度、数值跨度过滤；默认 2 轮，只保留紧的割
- **预处理**：边界传播、0-1 变量大 M 系数收紧、删除冗余行、提前判定不可行；不删除变量，无需还原
- 新参数：`Params::branching`、`cutRounds`、`presolve`；命令行 `--branch pc|frac`、`--cuts K`、`--no-presolve`

### 学习辅助
- `--trace`（`Params::trace`）：打印每一次换基（谁进基、谁离基、步长、既约成本）、每一个割平面、每个节点的来源、剪枝原因、启发式解和分支决定
- 5 个入门例子 `examples/basics/01～05`（一个变量 → 两个变量 → 整数 → 0-1 → 最小化），每个只引入一个新概念，中文逐行注释；README 新增入门例子讲解和常见 0-1 规则写法表
- 新例子 `examples/bakery.lp`（面包店整数版），README 代码解析新增调用链时序图、源码摘录、逐步实例、不变式、复杂度和扩展指南

### 效果（18 个整数规划评测集，对比 v1.0.0）
- 节点总数 47,304 → 34,034（减少 28%），总用时快 1.7 倍
- 生产排程例子：7,001 → 419 个节点，0.31 秒 → 0.03 秒
- 较大的随机混合题（200 道）：节点 33.5 万 → 4.1 万

### 修复
- 对拍发现：大量强分支换基后单纯形表有微小漂移，曾接受一个违反约束 3×10⁻⁵ 的伪解（目标 58.8，真实最优 31.9）。现在判定最优前会用原始矩阵复核每一行，并在接受整数解前做“抛光”（固定整数变量、用全新 LP 重解连续部分）

- 写代码解析时用 `--trace` 对拍发现：预处理给连续变量边界留的安全余量（1e-7）会被 LP 利用，再被接受整数解前的预检查（1e-6）误拒，导致一道可行题报“不可行”。余量改为 1e-9，含连续变量时预检查放宽到 1e-4，最终仍由抛光后的 1e-7 严格检查把关
- 新增绝对 MIP 间隙 `Params::mipAbsGap`（默认 1e-6，对应 CPLEX EpAGap），命令行 `--absgap`
- 已知局限：整数变量无界且 LP 界沿射线不变时，分支定界可能无法在节点上限内证明最优（答案通常已是最优）；对拍脚本把这种情况单独统计

### 测试
- 新增与 Google OR-Tools 对拍：`tools/verify_with_ortools.py`、`tools/fuzz_vs_ortools.py`（GLOP／SCIP，不一致时请 HiGHS 裁判，纯 LP 顺带对比迭代次数）。首批 1,030 道随机题（混合整数 1,000、纯 LP 30）全部一致；纯 LP 迭代次数中位数约为 GLOP 的 1.15 倍（GLOP 含预处理，仅作参考）
- 对拍中发现 OR-Tools 的两处行为并已在脚本中处理：MPSolver 把 GLOP 的“不可行或无界”报成“不可行”（500 道题中有 69 道）；LP 松弛无界的整数题，SCIP 会一直搜索
- 新增预处理、Gomory 割有效性（288 个割 × 24,532 个整数点）测试；暴力枚举测试在 3 组参数下运行
- 与 HiGHS 对拍约 4,000 道（混合、较大混合、背包、纯 LP）全部一致

## [1.0.0] - 2026-11-19

第一个正式版本。

### 求解内核
- 有界变量单纯形：每条约束配一个松弛变量（`A x − s = 0`），变量边界不占约束行，无需人工变量
- 原始单纯形：组合式第一阶段（最小化越界量之和）+ 第二阶段，支持 bound flip
- 对偶单纯形：基对偶可行时自动使用；对偶目标达到截断值时提前停止
- 基的保存与增量恢复；定期从原矩阵重建单纯形表，抑制舍入误差
- Dantzig 定价，退化时切换 Bland 规则防止循环

### 混合整数规划
- 分支定界 + 下潜：子节点从父节点的单纯形表热启动
- 兄弟节点保存父节点的基；最优界优先选点；最分数变量分支
- 取整启发式；整数目标函数的界加强；相对间隙、节点上限、时间上限

### 建模与输入输出
- Concert 风格 C++ API：`2 * x + 3 * y <= 12`
- CPLEX LP 格式读取与写出（Minimize/Maximize、Subject To、Bounds、General、Binary、End）
- 命令行：`--relax`、`--gap`、`--nodes`、`--time`、`--quiet`、`--all`、`--write`，类 CPLEX 节点日志

### 例子
- 入门：面包店生产计划（LP）、投资项目选择（0-1）
- 复杂：3 产品 × 6 周生产排程（最低 35,615 元）、餐厅 8 人一周排班（最低 6,571 元）

### 工程质量
- GitHub Actions：Linux / macOS 编译测试、AddressSanitizer + UBSan、与 HiGHS 自动对拍、基准对比
- 工具：随机模型生成器 `minicplex_gen`、批量求解 `minicplex_bench`、`tools/fuzz_vs_highs.py`、`tools/bench_compare.py`

### 性能（bench/ 中 13 个模型，对比早期 v0.1 内核）
- 单纯形迭代：777,609 → 40,804（减少 95%）
- 总用时：2.78 秒 → 约 0.6 秒（本地），CI 机器上快 6.9 倍

### 修复
- 导出 LP 文件时，被固定为 0 的 0-1 变量会丢失边界

### 已知限制
- 稠密单纯形表，适合几百行 / 列规模的模型
- 不支持二次规划、SOS、半连续变量、MPS 文件、范围约束

## [0.1.0] - 2026-11-18

- 初始版本：两阶段稠密单纯形、最优界优先分支定界、CPLEX LP 读写、命令行、单元测试
