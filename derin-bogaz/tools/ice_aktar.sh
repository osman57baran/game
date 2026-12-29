#!/bin/bash
# Yeni insan dokularının içe aktarma ayarı (sıkıştırma + mipmap)
for f in assets/insan/*.import; do sed -i 's/compress\/mode=0/compress\/mode=2/; s/mipmaps\/generate=false/mipmaps\/generate=true/; s/detect_3d\/compress_to=1/detect_3d\/compress_to=0/' $f; case $(basename $f) in n_*|duz_n*) sed -i 's/compress\/normal_map=[02]/compress\/normal_map=1/' $f;; *) sed -i 's/compress\/normal_map=[01]/compress\/normal_map=2/' $f;; esac; done
