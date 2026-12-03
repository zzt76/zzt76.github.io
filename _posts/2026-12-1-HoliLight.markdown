---
layout: post
title:  "HoliLight: Holistic Lighting Understanding, Estimation, and Editing"
date:   2026-12-01 13:56:59 +00:00
image: images/holilight/env_-90_35.jpg
categories: research
author: "Zitian Zhang"
authors: "<strong>Zitian Zhang</strong>, Sam Sartor, Valentin Deschaintre, Michael Fischer, Zhixin Shu, Yannick Hold-Geoffroy, Jean-François Lalonde, Iliyan Georgiev"
venue: "arXiv 2026"
arxiv: https://arxiv.org/abs/2612.02776
website: https://lvsn.github.io/HoliLight
# Interactive figure (_includes/light-demo.html): the 360° environment map HoliLight generates from one photo (dashed),
# relit with one light moved around the room, from inside the photo to behind the camera: images/holilight/env_<az>_<el>.jpg.
light_demo:
  dir: images/holilight
  start: "-90_35"
  # One quoted string: YAML would read an unquoted -180_35 as the integer -18035.
  frames: "-180_35 -150_35 -120_35 -90_35 -60_35 -30_35 0_35 30_35 60_35 90_35 120_35 150_35
           -180_60 -150_60 -120_60 -90_60 -60_60 -30_60 0_60 30_60 60_60 90_60 120_60 150_60
           -30_10 0_10 30_10"
---
A holistic framework for light understanding, environment-map estimation, and image relighting. Treating regular photos as center-crops of 360° panoramas lets one model handle both, and enables editing off-screen light sources and environment maps.
