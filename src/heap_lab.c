/*
 * Heap memory-safety laboratory — intentionally unsafe modes are local only.
 * Build the entire program with AddressSanitizer and use a disposable process.
 * No shellcode, exploitation primitives, or external targets are involved.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CAPACITY 32u

static int safe_lifetime(void) {
    unsigned char *buffer = malloc(CAPACITY);
    if (buffer == NULL) {
        fputs("allocation failed\n", stderr);
        return 2;
    }
    memset(buffer, 'L', CAPACITY);
    printf("SAFE_LIFETIME: byte=%c\n", buffer[0]);
    free(buffer);
    buffer = NULL;
    return 0;
}

static int unsafe_lifetime(void) {
    unsigned char *buffer = malloc(CAPACITY);
    if (buffer == NULL) {
        fputs("allocation failed\n", stderr);
        return 2;
    }
    memset(buffer, 'U', CAPACITY);
    free(buffer);
    /* INTENTIONAL BUG: a read after the allocation has been freed. */
    volatile unsigned char observed = ((volatile unsigned char *)buffer)[0];
    printf("UNREACHABLE_UAF: %u\n", (unsigned)observed);
    return 0;
}

static int safe_bounds(void) {
    char *buffer = malloc(CAPACITY);
    if (buffer == NULL) {
        fputs("allocation failed\n", stderr);
        return 2;
    }
    memset(buffer, 'B', CAPACITY - 1u);
    buffer[CAPACITY - 1u] = '\0';
    printf("SAFE_BOUNDS: length=%zu\n", strlen(buffer));
    free(buffer);
    return 0;
}

static int unsafe_bounds(void) {
    char *buffer = malloc(CAPACITY);
    if (buffer == NULL) {
        fputs("allocation failed\n", stderr);
        return 2;
    }
    memset(buffer, 'B', CAPACITY);
    /* INTENTIONAL BUG: the one-past-end index is not valid to write. */
    ((volatile char *)buffer)[CAPACITY] = '\0';
    free(buffer);
    puts("UNREACHABLE_OVERFLOW");
    return 0;
}

static void usage(const char *program) {
    fprintf(stderr, "usage: %s safe-lifetime|safe-bounds|uaf|overflow\n", program);
}

int main(int argc, char **argv) {
    if (argc != 2) {
        usage(argv[0]);
        return 2;
    }
    if (strcmp(argv[1], "safe-lifetime") == 0) return safe_lifetime();
    if (strcmp(argv[1], "safe-bounds") == 0) return safe_bounds();
    if (strcmp(argv[1], "uaf") == 0) return unsafe_lifetime();
    if (strcmp(argv[1], "overflow") == 0) return unsafe_bounds();
    usage(argv[0]);
    return 2;
}
