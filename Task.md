# Task Description: PotBot

Develop the tool described in this document. Before starting development, give me an overview of your implementation and ask me for design choices if required.

## General Goal
PotBot shall be an executable software tool, to help design the shape / size of pottery to achieve a desired volume. In the tool, the user can select one of several pottery objects (cups, jugs, etc.), configure dimensions and the tool will a) calculate the final value of the object and b) show a visualization of the object, to check its proportions visually. As pottery shrinks during drying and firing, the tool shall also account for these changes. The dimensions always refer to wet clay (during shaping/pottery) but the volume is calculated based on the fired final size. The length scales by 11.5% from wet to fired. So 10 cm wet become 8.85 cm fired.

## Architecture
The tool can be programmed in a programming language of your choice, but give me your suggestion first. It shall be readable and easy to unserstand for me, if I check the code. The final result is an executable tool that runs on windows with minimal requirements and small size. It has simple input fields for the dimensions and a visualization pane. The display language is German, the code and comments in the code are in English.

## Pottery objects
The following pottery objects are available:
1. "Gerade Tasse": Cup with a regular diameter / straight wall and rounded bottom edge. Dimensions for parametrization: Height, Diameter, height of the rounded bottom (i.e. radius of the rounding).
2. "Bauchige Tasse": Cup with rounded/spherical wall. Dimensions for parametrization: Height, Top Diameter, Bottom Diameter, Max. middle diameter.
3. "Krug": Jug with straight, slanted walls. Dimensions for parametrization: Height, Bottom Diameter, Top Diameter. 

The Dimension values always refer to inside dimensions (dimensions to be used to calculate volume directly, you do not need to accound for wall thickness).

## Other requirements
Dimensions are in cm (centimeters) and volumes in dl (decilitres).

## Optional
The tool shall be used on windows for now, but an implementation as app on an android should be made possible in the future, without too much of a change in software environment.