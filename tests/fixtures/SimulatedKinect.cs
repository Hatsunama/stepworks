using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Threading;
#if V1
using State = Microsoft.Kinect.JointTrackingState;
using Rider = Microsoft.Kinect.Skeleton;
#else
using State = Microsoft.Kinect.TrackingState;
using Rider = Microsoft.Kinect.Body;
#endif

namespace Microsoft.Kinect
{
#if V1
    public enum JointType { HipCenter, ShoulderCenter }
    public enum JointTrackingState { NotTracked, Inferred, Tracked }
    public enum SkeletonTrackingState { NotTracked, Tracked }
    public enum KinectStatus { Connected }

    public class Skeleton
    {
        public SkeletonTrackingState TrackingState;
        public int TrackingId;
        public Dictionary<JointType, Joint> Joints;
    }

    public class KinectSensor
    {
        public static KinectSensor[] KinectSensors = { new KinectSensor() };
        public KinectStatus Status = KinectStatus.Connected;
        public SkeletonStream SkeletonStream = new SkeletonStream();
        public void Start() {}
        public void Stop() {}
    }

    public class SkeletonStream
    {
        public int FrameSkeletonArrayLength = 6;
        public void Enable() {}
        public Frame OpenNextFrame(int timeout) { return new Frame(); }
    }
#else
    public enum JointType { SpineBase, SpineShoulder }
    public enum TrackingState { NotTracked, Inferred, Tracked }

    public class Body
    {
        public bool IsTracked;
        public ulong TrackingId;
        public Dictionary<JointType, Joint> Joints;
    }

    public class KinectSensor
    {
        public static KinectSensor GetDefault() { return new KinectSensor(); }
        public bool IsOpen;
        public BodyFrameSource BodyFrameSource = new BodyFrameSource();
        public void Open() { IsOpen = true; }
        public void Close() { IsOpen = false; }
    }

    public class BodyFrameSource
    {
        public int BodyCount = 6;
        public BodyFrameReader OpenReader() { return new BodyFrameReader(); }
    }

    public class BodyFrameReader : IDisposable
    {
        public Frame AcquireLatestFrame() { return new Frame(); }
        public void Dispose() {}
    }
#endif

    public struct Point { public float X, Y, Z; }

    public struct Joint
    {
        public State TrackingState;
        public Point Position;

        public Joint(State state, float x, float y, float z)
        {
            TrackingState = state;
            Position = new Point { X = x, Y = y, Z = z };
        }
    }

    public class Frame : IDisposable
    {
        static readonly Stopwatch Clock = new Stopwatch();
        static readonly string PoseFile = Environment.GetEnvironmentVariable("STEPWORKS_TEST_POSE");
        static string pose = "neutral";
        public void Dispose() {}

        static Rider Sample(bool tracked, State hip, State shoulder, float lean = 0, float dip = 0)
        {
            var rider = new Rider();
#if V1
            rider.TrackingState = tracked ? SkeletonTrackingState.Tracked : SkeletonTrackingState.NotTracked;
            rider.TrackingId = int.MaxValue;
            const JointType lower = JointType.HipCenter, upper = JointType.ShoulderCenter;
#else
            rider.IsTracked = tracked;
            rider.TrackingId = ulong.MaxValue - 1;
            const JointType lower = JointType.SpineBase, upper = JointType.SpineShoulder;
#endif
            rider.Joints = new Dictionary<JointType, Joint> {
                { lower, new Joint(hip, .125f, -.25f - dip, 2) },
                { upper, new Joint(shoulder, .125f + lean, .25f - dip, 2.125f) }
            };
            return rider;
        }

#if V1
        public void CopySkeletonDataTo(Skeleton[] slots)
#else
        public void GetAndRefreshBodyData(Body[] slots)
#endif
        {
            if (Clock.IsRunning) Thread.Sleep(33);
            else Clock.Start();
            if (!String.IsNullOrEmpty(PoseFile))
            {
                // Share the file with the browser driver and ignore mid-write reads.
                using (var stream = File.Open(PoseFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                using (var reader = new StreamReader(stream))
                {
                    string next = reader.ReadToEnd();
                    if (next.Length > 0) pose = next;
                }
            }
            bool visible = Clock.ElapsedMilliseconds >= 350 && pose != "lost";
            float lean = pose == "left" ? -.18f : pose == "right" ? .18f : 0;

            // Only the last slot can ever survive both body and joint filtering.
            slots[0] = Sample(false, State.Tracked, State.Tracked);
            slots[1] = Sample(true, State.Inferred, State.Tracked);
            slots[2] = Sample(true, State.Tracked, State.Inferred);
            slots[3] = Sample(true, State.NotTracked, State.Tracked);
            slots[4] = Sample(true, State.Tracked, State.NotTracked);
            slots[5] = Sample(visible, State.Tracked, State.Tracked, lean, pose == "dip" ? .08f : 0);
        }
    }
}
