#include "timestride.h"
#include <assert.h>
int main(void) {
    const uint8_t text[] = "1969-12-31T23:59:59.999Z";
    int64_t parts[2], slot;
    assert(ts_parse(text,sizeof(text)-1,parts,2)==1 && parts[0]==-1);
    assert(ts_bucket(parts,1,60000,&slot,1)==1 && slot==-60000);
    int64_t t[]={1,1,2}, pairs[6];
    assert(ts_runs(t,3,0,1,pairs,6)==2 && pairs[1]==2);
    uint32_t bounds[]={0,sizeof(text)-1};
    int64_t batch[3];
    assert(ts_many(text,sizeof(text)-1,bounds,2,batch,3)==1 && batch[1]==-1);
    uint8_t formatted[24];
    assert(ts_format(-1,formatted,24)==24 && formatted[22]=='9');
    int32_t amounts[]={7,0,-2};
    int64_t bars[24];
    assert(ts_resample(t,3,amounts,3,NULL,0,2,0,bars,24)==2);
    assert(bars[0]==0 && bars[1]==2 && bars[4]==7 && bars[7]==0 && bars[11]==-2);
    return 0;
}
