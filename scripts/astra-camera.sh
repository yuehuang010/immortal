cd "$(dirname "$0")/.."
export BASE=http://localhost:5180/
end=$((SECONDS+14400))
while [ $SECONDS -lt $end ]; do
  if [ -e shots/request ]; then
    rm -f shots/request
    { node scripts/motion.mjs; TAG=-z34 ZOOM=34 node scripts/motion.mjs attack; node scripts/shot.mjs scene-battle; node scripts/extra.mjs; } > shots/log.txt 2>&1
    touch shots/ready
  fi
  sleep 2
done
