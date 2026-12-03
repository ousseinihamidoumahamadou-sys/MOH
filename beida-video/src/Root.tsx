import {Composition} from 'remotion';
import {BeidaPoster} from './Poster';
import {fontsLoaded} from './fonts';

void fontsLoaded;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="BeidaPost" component={BeidaPoster} durationInFrames={330} fps={30} width={1080} height={1350} />
      <Composition id="BeidaStory" component={BeidaPoster} durationInFrames={330} fps={30} width={1080} height={1920} />
    </>
  );
};
