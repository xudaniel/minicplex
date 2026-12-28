NAME          BAKERY
OBJSENSE
 MAX
ROWS
 N  profit
 L  flour
 L  labor
COLUMNS
    MARK0000  'MARKER'                 'INTORG'
    cake      profit             5   flour               6
    cake      labor              1
    bread     profit             4   flour               4
    bread     labor              2
    MARK0001  'MARKER'                 'INTEND'
RHS
    rhs       flour             24   labor               6
BOUNDS
 UP bnd       cake              10
 UP bnd       bread             10
ENDATA
