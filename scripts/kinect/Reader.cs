using System;
using System.Collections.Generic;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Kinect;

static class Reader
{
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

    static void Write(string model, List<object> bodies)
    {
        Console.WriteLine(Json.Serialize(new { model, bodies }));
    }

    static int Main()
    {
        try
        {
#if V1
            foreach (var sensor in KinectSensor.KinectSensors)
            {
                if (sensor.Status != KinectStatus.Connected) continue;
                sensor.SkeletonStream.Enable();
                sensor.Start();
                try
                {
                    var skeletons = new Skeleton[sensor.SkeletonStream.FrameSkeletonArrayLength];
                    while (sensor.Status == KinectStatus.Connected)
                    {
                        using (var frame = sensor.SkeletonStream.OpenNextFrame(250))
                        {
                            if (frame == null) continue;
                            frame.CopySkeletonDataTo(skeletons);
                        }
                        var bodies = new List<object>();
                        foreach (var body in skeletons)
                        {
                            if (body.TrackingState != SkeletonTrackingState.Tracked) continue;
                            var hip = body.Joints[JointType.HipCenter];
                            var shoulder = body.Joints[JointType.ShoulderCenter];
                            if (hip.TrackingState != JointTrackingState.Tracked ||
                                shoulder.TrackingState != JointTrackingState.Tracked) continue;
                            bodies.Add(Points(body.TrackingId.ToString(), hip, shoulder));
                        }
                        Write("v1", bodies);
                    }
                }
                finally { sensor.Stop(); }
                break;
            }
#elif V2
            var sensor = KinectSensor.GetDefault();
            if (sensor == null) return 1;
            sensor.Open();
            try
            {
                var slots = new Body[sensor.BodyFrameSource.BodyCount];
                using (var reader = sensor.BodyFrameSource.OpenReader())
                {
                    while (sensor.IsOpen)
                    {
                        using (var frame = reader.AcquireLatestFrame())
                        {
                            if (frame == null) { Thread.Sleep(8); continue; }
                            frame.GetAndRefreshBodyData(slots);
                        }
                        var bodies = new List<object>();
                        foreach (var body in slots)
                        {
                            if (body == null || !body.IsTracked) continue;
                            var hip = body.Joints[JointType.SpineBase];
                            var shoulder = body.Joints[JointType.SpineShoulder];
                            if (hip.TrackingState != TrackingState.Tracked ||
                                shoulder.TrackingState != TrackingState.Tracked) continue;
                            bodies.Add(Points(body.TrackingId.ToString(), hip, shoulder));
                        }
                        Write("v2", bodies);
                    }
                }
            }
            finally { sensor.Close(); }
#endif
        }
        catch (Exception) { return 1; }
        return 0;
    }

    static object Points(string id, Joint lower, Joint upper)
    {
        var a = lower.Position;
        var b = upper.Position;
        return new { id, hip = new[] { a.X, a.Y, a.Z }, shoulder = new[] { b.X, b.Y, b.Z } };
    }
}
