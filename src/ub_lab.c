/* Signed integer overflow is undefined in C. UBSan observes the deliberate bug. */
#include <limits.h>
#include <stdio.h>
#include <string.h>

int main(int argc, char **argv) {
    if (argc != 2) {
        fputs("usage: ub_lab safe|overflow\n", stderr);
        return 2;
    }
    if (strcmp(argv[1], "safe") == 0) {
        long long result = (long long)INT_MAX + 1LL;
        printf("SAFE_INTEGER: %lld\n", result);
        return 0;
    }
    if (strcmp(argv[1], "overflow") == 0) {
        volatile int value = INT_MAX;
        volatile int result = value + 1; /* INTENTIONAL UB. */
        printf("UNREACHABLE_INTEGER: %d\n", result);
        return 0;
    }
    fputs("usage: ub_lab safe|overflow\n", stderr);
    return 2;
}
