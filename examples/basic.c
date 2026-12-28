#include "timestride.h"
#include <assert.h>
int main(void) {
    const uint8_t text[] = "1969-12-31T23:59:59.999Z";
    int64_t parts[2], slot;
    assert(ts_parse(text,sizeof(text)-1,parts,2)==1 && parts[0]==-1);
    assert(ts_bucket(parts,1,60000,&slot,1)==1 && slot==-60000);
    int64_t t[]={1,1,2}, pairs[6];
    assert(ts_runs(t,3,0,1,pairs,6)==2 && pairs[1]==2);
    return 0;
}
