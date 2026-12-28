#include "timestride.h"
#include <assert.h>
int main(void) {
    const uint8_t text[] = "1969-12-31T23:59:59.999Z";
    int64_t parts[2], slot;
    assert(ts_parse(text,sizeof(text)-1,parts,2)==1 && parts[0]==-1);
    assert(ts_bucket(parts,1,60000,&slot,1)==1 && slot==-60000);
    return 0;
}
