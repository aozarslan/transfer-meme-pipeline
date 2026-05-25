import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setCodec("h264");
// CPU çekirdek sayısına göre paralel render — performans için 4
Config.setConcurrency(4);
// Daha agresif H.264 sıkıştırma (kalite vs boyut dengesi)
Config.setCrf(22);
